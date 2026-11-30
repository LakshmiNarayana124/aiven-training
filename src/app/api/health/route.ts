import { NextResponse } from "next/server";
import { getIntegrationReadiness } from "@/config/env";
import { checkKafkaHealth } from "@/infrastructure/kafka/client";
import { prisma } from "@/infrastructure/postgres/prisma";
import { checkValkeyHealth } from "@/infrastructure/valkey/client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const probe = searchParams.get("probe") === "true";
  const readiness = getIntegrationReadiness();

  if (!probe) {
    return NextResponse.json({
      status: "ok",
      service: "schedula",
      readiness,
      timestamp: new Date().toISOString(),
    });
  }

  let postgresStatus: { configured: boolean; connected: boolean; error?: string } = {
    configured: readiness.postgresConfigured,
    connected: false,
  };

  if (readiness.postgresConfigured) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      postgresStatus = { configured: true, connected: true };
    } catch (err) {
      postgresStatus = {
        configured: true,
        connected: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  const [valkeyStatus, kafkaStatus] = await Promise.all([
    checkValkeyHealth(),
    checkKafkaHealth(),
  ]);

  return NextResponse.json({
    status: postgresStatus.connected ? "ok" : "degraded",
    service: "schedula",
    readiness,
    checks: {
      postgres: postgresStatus,
      valkey: valkeyStatus,
      kafka: kafkaStatus,
    },
    timestamp: new Date().toISOString(),
  });
}
