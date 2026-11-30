import { EVENT_TOPICS } from "@/events/contracts";

export const KAFKA_TOPICS = EVENT_TOPICS;

export const KAFKA_CONSUMER_GROUPS = {
  NOTIFICATION_SERVICE: "notification-service",
} as const;
