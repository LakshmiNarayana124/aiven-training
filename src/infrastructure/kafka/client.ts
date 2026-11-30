import { Kafka, logLevel, type SASLOptions } from "kafkajs";
import { getKafkaEnvConfig, getOptionalEnvValue } from "@/config/env";

const globalForKafka = globalThis as unknown as {
  kafkaClient?: Kafka;
};

export function createKafkaClient(): Kafka {
  const cfg = getKafkaEnvConfig();

  let sasl: SASLOptions | undefined;
  if (cfg.username && cfg.password) {
    if (cfg.mechanism === "plain") {
      sasl = {
        mechanism: "plain",
        username: cfg.username,
        password: cfg.password,
      };
    } else if (cfg.mechanism === "scram-sha-512") {
      sasl = {
        mechanism: "scram-sha-512",
        username: cfg.username,
        password: cfg.password,
      };
    } else {
      sasl = {
        mechanism: "scram-sha-256",
        username: cfg.username,
        password: cfg.password,
      };
    }
  }

  return new Kafka({
    clientId: cfg.clientId,
    brokers: cfg.brokers,
    ssl: cfg.sslEnabled
      ? cfg.caCert
        ? { ca: [cfg.caCert], rejectUnauthorized: true }
        : { rejectUnauthorized: true }
      : false,
    sasl,
    logLevel:
      process.env.NODE_ENV === "development" ? logLevel.WARN : logLevel.ERROR,
    retry: {
      initialRetryTime: 300,
      retries: 5,
    },
  });
}

export function getKafkaClient(): Kafka {
  if (globalForKafka.kafkaClient) {
    return globalForKafka.kafkaClient;
  }
  const client = createKafkaClient();
  if (process.env.NODE_ENV !== "production") {
    globalForKafka.kafkaClient = client;
  }
  return client;
}

export async function checkKafkaHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  brokers?: string[];
  error?: string;
}> {
  const brokers = getOptionalEnvValue("KAFKA_BROKERS");
  if (!brokers) {
    return { configured: false, connected: false, error: "KAFKA_BROKERS not set" };
  }

  try {
    const kafka = createKafkaClient();
    const admin = kafka.admin();
    await admin.connect();
    const cluster = await admin.describeCluster();
    await admin.disconnect();
    return {
      configured: true,
      connected: true,
      brokers: cluster.brokers.map((b) => `${b.host}:${b.port}`),
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
