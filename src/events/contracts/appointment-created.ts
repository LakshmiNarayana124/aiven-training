import { z } from "zod";
import { baseEventEnvelopeSchema } from "./common";

export const AppointmentCreatedEventV1Schema = baseEventEnvelopeSchema.extend({
  eventType: z.literal("appointment.created"),
  eventVersion: z.literal(1),
  data: z.object({
    bookingId: z.string().min(1),
    hostId: z.string().min(1),
    guestEmail: z.string().email(),
    appointmentTypeId: z.string().min(1),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
  }),
});

export type AppointmentCreatedEventV1 = z.infer<
  typeof AppointmentCreatedEventV1Schema
>;

export function buildAppointmentCreatedEvent(input: {
  eventId: string;
  occurredAt?: string;
  bookingId: string;
  hostId: string;
  guestEmail: string;
  appointmentTypeId: string;
  startTime: string;
  endTime: string;
}): AppointmentCreatedEventV1 {
  return AppointmentCreatedEventV1Schema.parse({
    eventId: input.eventId,
    eventType: "appointment.created",
    eventVersion: 1,
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    data: {
      bookingId: input.bookingId,
      hostId: input.hostId,
      guestEmail: input.guestEmail,
      appointmentTypeId: input.appointmentTypeId,
      startTime: input.startTime,
      endTime: input.endTime,
    },
  });
}
