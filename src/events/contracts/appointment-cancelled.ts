import { z } from "zod";
import { baseEventEnvelopeSchema } from "./common";

export const AppointmentCancelledEventV1Schema = baseEventEnvelopeSchema.extend({
  eventType: z.literal("appointment.cancelled"),
  eventVersion: z.literal(1),
  data: z.object({
    bookingId: z.string().min(1),
    hostId: z.string().min(1),
    guestEmail: z.string().email(),
    appointmentTypeId: z.string().min(1),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    cancelledBy: z.enum(["HOST", "GUEST", "SYSTEM"]),
    reason: z.string().max(500).nullable().optional(),
  }),
});

export type AppointmentCancelledEventV1 = z.infer<
  typeof AppointmentCancelledEventV1Schema
>;

export function buildAppointmentCancelledEvent(input: {
  eventId: string;
  occurredAt?: string;
  bookingId: string;
  hostId: string;
  guestEmail: string;
  appointmentTypeId: string;
  startTime: string;
  endTime: string;
  cancelledBy: "HOST" | "GUEST" | "SYSTEM";
  reason?: string | null;
}): AppointmentCancelledEventV1 {
  return AppointmentCancelledEventV1Schema.parse({
    eventId: input.eventId,
    eventType: "appointment.cancelled",
    eventVersion: 1,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    data: {
      bookingId: input.bookingId,
      hostId: input.hostId,
      guestEmail: input.guestEmail,
      appointmentTypeId: input.appointmentTypeId,
      startTime: input.startTime,
      endTime: input.endTime,
      cancelledBy: input.cancelledBy,
      reason: input.reason ?? null,
    },
  });
}
