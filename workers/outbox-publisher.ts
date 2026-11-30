import os from "node:os";
import "dotenv/config";
import { OutboxStatus } from "@prisma/client";
import { getKafkaEnvConfig } from "@/config/env";
import { disconnectKafkaProducer, publishKafkaMessage } from "@/infrastructure/kafka/producer";
import { disconnectPrisma, prisma } from "@/infrastructure/postgres/prisma";
import { logger } from "@/shared/utils/logger";

const WORKER_ID = `${os.hostname()}-${process.pid}`;
const BATCH_SIZE = 20;
const POLL_INTERVAL_MS = 2000;
const MAX_RETRIES = 10;
const STALE_LOCK_SECONDS = 60;

interface ClaimedOutboxRow {
  id: string;
  aggregate_id: string;
  topic: string;
  event_type: string;
  payload: unknown;
  retry_count: number;
}

function computeBackoffSeconds(retryCount: number): number {
  return Math.min(300, Math.pow(2, Math.min(retryCount, 8)));
}

export async function publishOutboxBatch(): Promise<{
  claimed: number;
  published: number;
  failed: number;
}> {
  const claimed = await prisma.$transaction(async (tx) => {
    // Recover stale PROCESSING records if an earlier publisher crashed
    await tx.$executeRaw`
      UPDATE outbox_events
      SET status = 'FAILED',
          locked_at = NULL,
          locked_by = NULL,
          next_retry_at = NOW()
      WHERE status = 'PROCESSING'
        AND locked_at < NOW() - (${STALE_LOCK_SECONDS} * INTERVAL '1 second')
    `;

    const rows = await tx.$queryRaw<ClaimedOutboxRow[]>`
      WITH candidate AS (
        SELECT id
        FROM outbox_events
        WHERE status IN ('PENDING', 'FAILED')
          AND retry_count < ${MAX_RETRIES}
          AND next_retry_at <= NOW()
        ORDER BY created_at ASC
        LIMIT ${BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events o
      SET status = 'PROCESSING',
          locked_at = NOW(),
          locked_by = ${WORKER_ID},
          updated_at = NOW()
      FROM candidate
      WHERE o.id = candidate.id
      RETURNING o.id, o.aggregate_id, o.topic, o.event_type, o.payload, o.retry_count
    `;

    return rows;
  });

  if (claimed.length === 0) {
    return { claimed: 0, published: 0, failed: 0 };
  }

  let published = 0;
  let failed = 0;

  for (const row of claimed) {
    try {
      await publishKafkaMessage({
        topic: row.topic,
        key: row.aggregate_id,
        value: row.payload,
        headers: {
          eventType: row.event_type,
          outboxId: row.id,
        },
      });

      await prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: OutboxStatus.PUBLISHED,
          publishedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          lastError: null,
        },
      });
      published++;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      const nextRetryCount = row.retry_count + 1;
      const delaySeconds = computeBackoffSeconds(nextRetryCount);

      await prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: OutboxStatus.FAILED,
          retryCount: nextRetryCount,
          nextRetryAt: new Date(Date.now() + delaySeconds * 1000),
          lockedAt: null,
          lockedBy: null,
          lastError: errorMsg.slice(0, 1000),
        },
      });
      failed++;
      logger.error("Outbox event publication failed; scheduled retry", {
        outboxId: row.id,
        topic: row.topic,
        retryCount: nextRetryCount,
        delaySeconds,
        error: errorMsg,
      });
    }
  }

  return { claimed: claimed.length, published, failed };
}

async function main() {
  // Validate Kafka environment early so misconfiguration surfaces clearly
  getKafkaEnvConfig();

  const runOnce = process.argv.includes("--once");
  logger.info("Starting Schedula Outbox Publisher", {
    workerId: WORKER_ID,
    runOnce,
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Shutting down Outbox Publisher...");
    await disconnectKafkaProducer();
    await disconnectPrisma();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  if (runOnce) {
    const stats = await publishOutboxBatch();
    logger.info("Single outbox publish pass completed", stats);
    await shutdown();
    return;
  }

  while (!shuttingDown) {
    try {
      const stats = await publishOutboxBatch();
      if (stats.claimed > 0) {
        logger.info("Outbox batch processed", stats);
      }
    } catch (err) {
      logger.error("Outbox polling cycle failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1]?.endsWith("outbox-publisher.ts");

if (isDirectExecution) {
  main().catch(async (err) => {
    logger.error("Fatal Outbox Publisher error", {
      error: err instanceof Error ? err.message : String(err),
    });
    await disconnectKafkaProducer().catch(() => {});
    await disconnectPrisma().catch(() => {});
    process.exit(1);
  });
}
