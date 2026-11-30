import { z } from "zod";
import {
  optionalSafeUrlOrEmptySchema,
  timezoneSchema,
  usernameSchema,
} from "@/shared/validation/schemas";

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100),
  username: usernameSchema,
  profileImage: optionalSafeUrlOrEmptySchema,
  bio: z.string().trim().max(500).optional().nullable(),
  timezone: timezoneSchema,
});

export const updateSchedulingPolicySchema = z.object({
  defaultDurationMinutes: z.coerce.number().int().min(10).max(240),
  bufferMinutes: z.coerce.number().int().min(0).max(120),
  minNoticeMinutes: z.coerce.number().int().min(0).max(10080), // up to 7 days
  maxAdvanceDays: z.coerce.number().int().min(1).max(365),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateSchedulingPolicyInput = z.infer<
  typeof updateSchedulingPolicySchema
>;
