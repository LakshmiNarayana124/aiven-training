import { z } from "zod";
import {
  dateStringSchema,
  timeStringSchema,
} from "@/shared/validation/schemas";
import { timeStringToMinutes } from "@/shared/utils/time";

export const weeklyRuleItemSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isEnabled: z.boolean(),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
  })
  .refine(
    (rule) =>
      !rule.isEnabled ||
      timeStringToMinutes(rule.endTime) > timeStringToMinutes(rule.startTime),
    {
      message: "End time must be after start time for enabled days",
      path: ["endTime"],
    }
  );

export const updateAvailabilityConfigSchema = z.object({
  rules: z.array(weeklyRuleItemSchema).length(7),
  defaultDurationMinutes: z.coerce.number().int().min(10).max(240),
  bufferMinutes: z.coerce.number().int().min(0).max(120),
  minNoticeMinutes: z.coerce.number().int().min(0).max(10080),
  maxAdvanceDays: z.coerce.number().int().min(1).max(365),
});

export const createBreakSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6).nullable().optional(),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    label: z.string().trim().max(80).optional().nullable(),
  })
  .refine(
    (b) => timeStringToMinutes(b.endTime) > timeStringToMinutes(b.startTime),
    {
      message: "Break end time must be after start time",
      path: ["endTime"],
    }
  );

export const createUnavailableDateSchema = z.object({
  date: dateStringSchema,
  reason: z.string().trim().max(150).optional().nullable(),
});

export const publicAvailabilityQuerySchema = z.object({
  date: dateStringSchema,
  appointmentTypeId: z.string().min(1, "appointmentTypeId is required"),
});

export type UpdateAvailabilityConfigInput = z.infer<
  typeof updateAvailabilityConfigSchema
>;
export type CreateBreakInput = z.infer<typeof createBreakSchema>;
export type CreateUnavailableDateInput = z.infer<
  typeof createUnavailableDateSchema
>;
