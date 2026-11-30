import { DateTime } from "luxon";

export const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Amsterdam",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.trim().length === 0) return false;
  return DateTime.now().setZone(tz).isValid;
}

/**
 * Converts a YYYY-MM-DD date + HH:mm time in the host's IANA timezone into a UTC JS Date.
 */
export function hostLocalToUtcDate(
  dateStr: string,
  timeStr: string,
  timezone: string
): Date | null {
  const dt = DateTime.fromFormat(`${dateStr} ${timeStr}`, "yyyy-MM-dd HH:mm", {
    zone: timezone,
  });
  if (!dt.isValid) {
    return null;
  }
  return dt.toUTC().toJSDate();
}

export function utcDateToHostDateString(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date, { zone: "utc" })
    .setZone(timezone)
    .toFormat("yyyy-MM-dd");
}

export function formatDateTimeInZone(
  date: Date | string,
  timezone: string,
  format = "EEE, MMM d, yyyy · h:mm a"
): string {
  const dt =
    typeof date === "string"
      ? DateTime.fromISO(date, { zone: "utc" })
      : DateTime.fromJSDate(date, { zone: "utc" });
  return dt.setZone(timezone).toFormat(format);
}

export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTimeString(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
