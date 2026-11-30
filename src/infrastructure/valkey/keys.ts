export const VALKEY_TTLS = {
  AVAILABILITY_SECONDS: 300, // 5 minutes
  PROFILE_SECONDS: 600, // 10 minutes
  SLOT_LOCK_SECONDS: 15, // 15 seconds atomic reservation lock
  RATE_LIMIT_WINDOW_SECONDS: 60, // 1 minute sliding/fixed window
  IDEMPOTENCY_PENDING_SECONDS: 60,
  IDEMPOTENCY_COMPLETED_SECONDS: 86400, // 24 hours
} as const;

export const valkeyKeys = {
  availability: (hostId: string, date: string, appointmentTypeId: string) =>
    `availability:host:${hostId}:${date}:type:${appointmentTypeId}`,
  availabilityHostPattern: (hostId: string, date?: string) =>
    date ? `availability:host:${hostId}:${date}:*` : `availability:host:${hostId}:*`,
  slotLock: (hostId: string, date: string, time: string) =>
    `lock:host${hostId}:${date}:${time}`,
  rateLimit: (scope: string, identifier: string) =>
    `ratelimit:${scope}:${identifier}`,
  idempotency: (scope: string, key: string) =>
    `idempotency:${scope}:${key}`,
  profileByUsername: (username: string) =>
    `profile:username:${username.toLowerCase()}`,
};
