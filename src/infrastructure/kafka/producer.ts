import type { Producer } from "kafkajs";
import { getKafkaClient } from "./client";
import { logger } from "@/shared/utils/logger";

let sharedProducer: Producer | null = null;

export async function getKafkaProducer(): Promise<Producer> {
  if (sharedProducer) {
    return sharedProducer;
  }
  const kafka = getKafkaClient();
  const producer = kafka.producer({
    idempotent: true,
    maxInFlightRequests: 5,
    retry: {
      retries: 5,
    },
  });
  await producer.connect();
  sharedProducer = producer;
  return producer;
}

export async function publishKafkaMessage(input: {
  topic: string;
  key: string;
  value: unknown;
  headers?: Record<string, string>;
}): Promise<void> {
  const producer = await getKafkaProducer();
  await producer.send({
    topic: input.topic,
    acks: -1,
    messages: [
      {
        key: input.key,
        value: JSON.stringify(input.value),
        headers: input.headers,
      },
    ],
  });
  logger.info("Published Kafka event", {
    topic: input.topic,
    key: input.key,
  });
}

export async function disconnectKafkaProducer(): Promise<void> {
  if (sharedProducer) {
    await sharedProducer.disconnect();
    sharedProducer = null;
  }
}
