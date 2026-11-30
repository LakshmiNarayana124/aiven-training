import { z } from "zod";
import { colorHexSchema } from "@/shared/validation/schemas";

export const createAppointmentTypeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(100),
  description: z.string().trim().max(600).optional().nullable(),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(10, "Minimum duration is 10 minutes")
    .max(240, "Maximum duration is 240 minutes"),
  meetingLocation: z
    .string()
    .trim()
    .min(2, "Meeting location or link is required")
    .max(300),
  color: colorHexSchema.default("#2563EB"),
  isActive: z.boolean().default(true),
});

export const updateAppointmentTypeSchema = createAppointmentTypeSchema.partial();

export type CreateAppointmentTypeInput = z.infer<
  typeof createAppointmentTypeSchema
>;
export type UpdateAppointmentTypeInput = z.infer<
  typeof updateAppointmentTypeSchema
>;
