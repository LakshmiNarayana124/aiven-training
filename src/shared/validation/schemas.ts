import { z } from "zod";
import { DateTime } from "luxon";
import { isValidTimeZone } from "@/shared/utils/time";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address")
  .max(254);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters")
  .max(40, "Username must be at most 40 characters")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Username can only contain lowercase letters, numbers, and single hyphens"
  );

export const timezoneSchema = z
  .string()
  .trim()
  .refine((tz) => isValidTimeZone(tz), {
    message: "Invalid IANA time zone (for example, America/New_York or Asia/Kolkata)",
  });

export const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:mm 24-hour format");

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine(
    (date) => {
      const parsed = DateTime.fromFormat(date, "yyyy-MM-dd", { zone: "utc" });
      return parsed.isValid && parsed.toFormat("yyyy-MM-dd") === date;
    },
    { message: "Date must be a real calendar date" }
  );

export const colorHexSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid 6-digit hex code");

export const optionalSafeUrlOrEmptySchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      return val.startsWith("https://") || val.startsWith("http://");
    },
    { message: "URL must start with https:// or http://" }
  );
