import crypto from "node:crypto";
import Redis from "ioredis";
import { getOptionalEnvValue } from "@/config/env";
import { logger } from "@/shared/utils/logger";
import { VALKEY_TTLS, valkeyKeys } from "./keys";

const globalForValkey = globalThis as unknown as {
  valkeyClient?: Redis | null;
};

function createValkeyClient(): Redis | null {
  const url = getOptionalEnvValue("VALKEY_URL");
  if (!url) {
    return null;
  }

  const isTls = url.startsWith("rediss://");
  const client = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 4000,
    retryStrategy: (times) => {
      if (times > 3) return null;
      return Math.min(times * 200, 1000);
    },
    ...(isTls ? { tls: { rejectUnauthorized: true } } : {}),
  });

  client.on("error", (err) => {
    logger.warn("Valkey connection error", { message: err.message });
  });

  return client;
}

export function getValkeyClient(): Redis | null {
  if (globalForValkey.valkeyClient !== undefined) {
    return globalForValkey.valkeyClient;
  }

  const client = createValkeyClient();
  if (process.env.NODE_ENV !== "production") {
    globalForValkey.valkeyClient = client;
  }
  return client;
}

async function ensureConnected(client: Redis): Promise<boolean> {
  if (client.status === "ready") return true;
  if (client.status === "connecting" || client.status === "connect") {
    return true;
  }
  try {
    await client.connect();
    return true;
  } catch (err) {
    logger.warn("Valkey unavailable; degrading gracefully", {
      message: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export async function valkeyGetJson<T>(key: string): Promise<T | null> {
  const client = getValkeyClient();
  if (!client) return null;
  try {
    if (!(await ensureConnected(client))) return null;
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    logger.warn("Valkey getJson failed", {
      key,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function valkeySetJson(
  key: string,
  value: unknown,
  ttlSeconds: number
): Promise<void> {
  const client = getValkeyClient();
  if (!client) return;
  try {
    if (!(await ensureConnected(client))) return;
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch (err) {
    logger.warn("Valkey setJson failed", {
      key,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function valkeyDelete(key: string): Promise<void> {
  const client = getValkeyClient();
  if (!client) return;
  try {
    if (!(await ensureConnected(client))) return;
    await client.del(key);
  } catch (err) {
    logger.warn("Valkey delete failed", {
      key,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function valkeyDeleteByPattern(pattern: string): Promise<number> {
  const client = getValkeyClient();
  if (!client) return 0;
  try {
    if (!(await ensureConnected(client))) return 0;
    let cursor = "0";
    let deleted = 0;
    do {
      const [nextCursor, keys] = await client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await client.del(...keys);
      }
    } while (cursor !== "0");
    return deleted;
  } catch (err) {
    logger.warn("Valkey scan/delete failed", {
      pattern,
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}

export interface SlotLockHandle {
  key: string;
  token: string;
  acquired: boolean;
  degraded: boolean;
}

const RELEASE_LOCK_LUA = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`;

export async function acquireSlotLock(
  hostId: string,
  date: string,
  time: string,
  ttlSeconds = VALKEY_TTLS.SLOT_LOCK_SECONDS
): Promise<SlotLockHandle> {
  const key = valkeyKeys.slotLock(hostId, date, time);
  const token = crypto.randomUUID();
  const client = getValkeyClient();

  if (!client) {
    return { key, token, acquired: true, degraded: true };
  }

  try {
    if (!(await ensureConnected(client))) {
      return { key, token, acquired: true, degraded: true };
    }
    const result = await client.set(key, token, "EX", ttlSeconds, "NX");
    return {
      key,
      token,
      acquired: result === "OK",
      degraded: false,
    };
  } catch (err) {
    logger.warn("Valkey slot lock error; falling back to PostgreSQL transaction guard", {
      key,
      error: err instanceof Error ? err.message : String(err),
    });
    return { key, token, acquired: true, degraded: true };
  }
}

export async function releaseSlotLock(handle: SlotLockHandle): Promise<void> {
  if (handle.degraded || !handle.acquired) return;
  const client = getValkeyClient();
  if (!client) return;
  try {
    if (!(await ensureConnected(client))) return;
    await client.eval(RELEASE_LOCK_LUA, 1, handle.key, handle.token);
  } catch (err) {
    logger.warn("Valkey slot lock release failed", {
      key: handle.key,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterSeconds: number;
}

const RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("TTL", KEYS[1])
return { current, ttl }
`;

export async function checkRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds = VALKEY_TTLS.RATE_LIMIT_WINDOW_SECONDS
): Promise<RateLimitResult> {
  const client = getValkeyClient();
  if (!client) {
    return { allowed: true, remaining: limit, resetAfterSeconds: windowSeconds };
  }

  const key = valkeyKeys.rateLimit(scope, identifier);
  try {
    if (!(await ensureConnected(client))) {
      return { allowed: true, remaining: limit, resetAfterSeconds: windowSeconds };
    }
    const raw = (await client.eval(
      RATE_LIMIT_LUA,
      1,
      key,
      String(windowSeconds)
    )) as [number, number];
    const count = Number(raw[0]);
    const ttl = Math.max(1, Number(raw[1]));
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAfterSeconds: ttl,
    };
  } catch (err) {
    logger.warn("Valkey rate limit check failed; allowing request", {
      key,
      error: err instanceof Error ? err.message : String(err),
    });
    return { allowed: true, remaining: limit, resetAfterSeconds: windowSeconds };
  }
}

export type IdempotencyRecord<T> =
  | { status: "PENDING" }
  | { status: "COMPLETED"; response: T };

export async function getIdempotencyRecord<T>(
  scope: string,
  idempotencyKey: string
): Promise<IdempotencyRecord<T> | null> {
  return valkeyGetJson<IdempotencyRecord<T>>(
    valkeyKeys.idempotency(scope, idempotencyKey)
  );
}

export async function claimIdempotencyKey(
  scope: string,
  idempotencyKey: string
): Promise<boolean> {
  const client = getValkeyClient();
  if (!client) return true;
  const key = valkeyKeys.idempotency(scope, idempotencyKey);
  try {
    if (!(await ensureConnected(client))) return true;
    const res = await client.set(
      key,
      JSON.stringify({ status: "PENDING" }),
      "EX",
      VALKEY_TTLS.IDEMPOTENCY_PENDING_SECONDS,
      "NX"
    );
    return res === "OK";
  } catch {
    return true;
  }
}

export async function storeIdempotencyResult<T>(
  scope: string,
  idempotencyKey: string,
  response: T
): Promise<void> {
  await valkeySetJson(
    valkeyKeys.idempotency(scope, idempotencyKey),
    { status: "COMPLETED", response },
    VALKEY_TTLS.IDEMPOTENCY_COMPLETED_SECONDS
  );
}

export async function releaseIdempotencyKey(
  scope: string,
  idempotencyKey: string
): Promise<void> {
  await valkeyDelete(valkeyKeys.idempotency(scope, idempotencyKey));
}

export async function checkValkeyHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  const client = getValkeyClient();
  if (!client) {
    return { configured: false, connected: false, error: "VALKEY_URL not set" };
  }
  const start = Date.now();
  try {
    if (!(await ensureConnected(client))) {
      return { configured: true, connected: false, error: "Connection failed" };
    }
    const pong = await client.ping();
    return {
      configured: true,
      connected: pong === "PONG",
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
