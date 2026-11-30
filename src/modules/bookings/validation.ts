import { z } from "zod";
import { BookingStatus } from "@prisma/client";
import { emailSchema, timezoneSchema } from "@/shared/validation/schemas";

export const createPublicBookingSchema = z.object({
  appointmentTypeId: z.string().min(1, "Please select an appointment type"),
  startTime: z
    .string()
    .datetime({ message: "Valid ISO startTime is required" }),
  guestName: z
    .string()
    .trim()
    .min(2, "Your name must be at least 2 characters")
    .max(120),
  guestEmail: emailSchema,
  guestNotes: z.string().trim().max(1000).optional().nullable(),
  guestTimezone: timezoneSchema.default("UTC"),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export const rescheduleBookingSchema = z.object({
  startTime: z
    .string()
    .datetime({ message: "Valid ISO startTime is required" }),
  note: z.string().trim().max(500).optional().nullable(),
});

export const listBookingsFilterSchema = z.object({
  status: z
    .enum([
      "ALL",
      BookingStatus.PENDING,
      BookingStatus.CONFIRMED,
      BookingStatus.COMPLETED,
      BookingStatus.CANCELLED,
    ])
    .default("ALL"),
  search: z.string().trim().max(120).optional(),
});
