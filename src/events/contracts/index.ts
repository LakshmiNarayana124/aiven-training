import {
  AppointmentCreatedEventV1,
  AppointmentCreatedEventV1Schema,
} from "./appointment-created";
import {
  AppointmentCancelledEventV1,
  AppointmentCancelledEventV1Schema,
} from "./appointment-cancelled";

export {
  AppointmentCreatedEventV1Schema,
  buildAppointmentCreatedEvent,
  type AppointmentCreatedEventV1,
} from "./appointment-created";
export {
  AppointmentCancelledEventV1Schema,
  buildAppointmentCancelledEvent,
  type AppointmentCancelledEventV1,
} from "./appointment-cancelled";

export type SchedulaKafkaEvent =
  | AppointmentCreatedEventV1
  | AppointmentCancelledEventV1;

export const EVENT_TOPICS = {
  APPOINTMENT_CREATED: "appointment-created",
  APPOINTMENT_CANCELLED: "appointment-cancelled",
} as const;

export function parseAppointmentEvent(
  topic: string,
  payload: unknown
): SchedulaKafkaEvent {
  if (topic === EVENT_TOPICS.APPOINTMENT_CREATED) {
    return AppointmentCreatedEventV1Schema.parse(payload);
  }
  if (topic === EVENT_TOPICS.APPOINTMENT_CANCELLED) {
    return AppointmentCancelledEventV1Schema.parse(payload);
  }
  throw new Error(`Unsupported Kafka event topic: ${topic}`);
}
