import "dotenv/config";
import { ZodError } from "zod";
import { getKafkaEnvConfig } from "@/config/env";
import { parseAppointmentEvent } from "@/events/contracts";
import { getKafkaClient } from "@/infrastructure/kafka/client";
import { KAFKA_CONSUMER_GROUPS, KAFKA_TOPICS } from "@/infrastructure/kafka/topics";
import { disconnectPrisma } from "@/infrastructure/postgres/prisma";
import { notificationService } from "@/modules/notifications";
import { logger } from "@/shared/utils/logger";

const MAX_PROCESSING_ATTEMPTS = 3;
const RETRY_BASE_MS = 1000;

async function processWithRetry<T>(
  fn: () => Promise<T>,
  attempts = MAX_PROCESSING_ATTEMPTS
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        const delay = RETRY_BASE_MS * Math.pow(2, attempt - 1);
        logger.warn("Transient notification processing error; retrying", {
          attempt,
          delayMs: delay,
          error: err instanceof Error ? err.message : String(err),
        });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

async function main() {
  getKafkaEnvConfig();
  const kafka = getKafkaClient();

  const consumer = kafka.consumer({
    groupId: KAFKA_CONSUMER_GROUPS.NOTIFICATION_SERVICE,
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Shutting down Notification Worker...");
    await consumer.disconnect().catch(() => {});
    await disconnectPrisma().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await consumer.connect();
  await consumer.subscribe({
    topic: KAFKA_TOPICS.APPOINTMENT_CREATED,
    fromBeginning: false,
  });
  await consumer.subscribe({
    topic: KAFKA_TOPICS.APPOINTMENT_CANCELLED,
    fromBeginning: false,
  });

  logger.info("Notification Worker connected and subscribed", {
    groupId: KAFKA_CONSUMER_GROUPS.NOTIFICATION_SERVICE,
    topics: [
      KAFKA_TOPICS.APPOINTMENT_CREATED,
      KAFKA_TOPICS.APPOINTMENT_CANCELLED,
    ],
  });

  await consumer.run({
    autoCommit: false,
    eachMessage: async ({ topic, partition, message }) => {
      const rawValue = message.value?.toString("utf-8");
      const nextOffset = (BigInt(message.offset) + BigInt(1)).toString();

      if (!rawValue) {
        logger.warn("Received empty Kafka message; committing offset", {
          topic,
          partition,
          offset: message.offset,
        });
        await consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
        return;
      }

      let parsedEvent;
      try {
        const json = JSON.parse(rawValue);
        parsedEvent = parseAppointmentEvent(topic, json);
      } catch (err) {
        // Poison message / invalid contract: log and commit so partition doesn't stall
        logger.error("Invalid Kafka event payload; skipping poison message", {
          topic,
          partition,
          offset: message.offset,
          error:
            err instanceof ZodError
              ? err.issues.map((i) => i.message).join("; ")
              : err instanceof Error
                ? err.message
                : String(err),
        });
        await consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
        return;
      }

      try {
        const result = await processWithRetry(() =>
          notificationService.processBookingNotificationEvent(parsedEvent)
        );
        await consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
        logger.info("Committed Kafka offset after notification processing", {
          topic,
          partition,
          offset: message.offset,
          eventId: parsedEvent.eventId,
          duplicate: result.duplicate,
        });
      } catch (err) {
        // Do NOT commit offset on transient/downstream failure so Kafka redelivers
        logger.error(
          "Notification processing failed after retries; offset NOT committed",
          {
            topic,
            partition,
            offset: message.offset,
            eventId: parsedEvent.eventId,
            error: err instanceof Error ? err.message : String(err),
          }
        );
        throw err;
      }
    },
  });
}

main().catch(async (err) => {
  logger.error("Fatal Notification Worker error", {
    error: err instanceof Error ? err.message : String(err),
  });
  await disconnectPrisma().catch(() => {});
  process.exit(1);
});
