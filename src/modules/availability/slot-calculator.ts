import { DateTime } from "luxon";

export interface WorkingRuleInput {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  isEnabled: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface BreakPeriodInput {
  dayOfWeek: number | null; // null = every day
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface BookedIntervalInput {
  startTime: Date;
  endTime: Date;
}

export interface CalculatedSlot {
  startTimeUtc: string;
  endTimeUtc: string;
  time24HostTz: string;
  labelHostTz: string;
}

export interface SlotCalculationParams {
  targetDate: string; // YYYY-MM-DD in host timezone
  hostTimezone: string;
  durationMinutes: number;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
  rules: WorkingRuleInput[];
  breaks: BreakPeriodInput[];
  unavailableDates: string[];
  existingBookings: BookedIntervalInput[];
  now?: Date;
}

export interface SlotCalculationResult {
  date: string;
  hostTimezone: string;
  unavailableReason: string | null;
  slots: CalculatedSlot[];
}

function overlaps(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

export function calculateAvailableSlots(
  params: SlotCalculationParams
): SlotCalculationResult {
  const nowDt = DateTime.fromJSDate(params.now ?? new Date(), { zone: "utc" });
  const hostNow = nowDt.setZone(params.hostTimezone);
  const targetDayStart = DateTime.fromFormat(params.targetDate, "yyyy-MM-dd", {
    zone: params.hostTimezone,
  }).startOf("day");

  if (!targetDayStart.isValid) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: "Invalid date",
      slots: [],
    };
  }

  const todayStart = hostNow.startOf("day");
  if (targetDayStart < todayStart) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: "Past dates cannot be booked",
      slots: [],
    };
  }

  const maxDateStart = todayStart.plus({ days: params.maxAdvanceDays });
  if (targetDayStart > maxDateStart) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: `Bookings are only open up to ${params.maxAdvanceDays} days in advance`,
      slots: [],
    };
  }

  if (params.unavailableDates.includes(params.targetDate)) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: "Host is unavailable on this date",
      slots: [],
    };
  }

  // Luxon weekday: 1=Mon..7=Sun -> convert to 0=Sun..6=Sat
  const dayOfWeek = targetDayStart.weekday % 7;
  const rule = params.rules.find((r) => r.dayOfWeek === dayOfWeek);
  if (!rule || !rule.isEnabled) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: "Host does not accept bookings on this day of week",
      slots: [],
    };
  }

  const workStart = DateTime.fromFormat(
    `${params.targetDate} ${rule.startTime}`,
    "yyyy-MM-dd HH:mm",
    { zone: params.hostTimezone }
  );
  const workEnd = DateTime.fromFormat(
    `${params.targetDate} ${rule.endTime}`,
    "yyyy-MM-dd HH:mm",
    { zone: params.hostTimezone }
  );

  if (!workStart.isValid || !workEnd.isValid || workEnd <= workStart) {
    return {
      date: params.targetDate,
      hostTimezone: params.hostTimezone,
      unavailableReason: "Invalid working hours configuration",
      slots: [],
    };
  }

  // Convert applicable break periods to UTC intervals on targetDate
  const breakIntervals = params.breaks
    .filter((b) => b.dayOfWeek === null || b.dayOfWeek === dayOfWeek)
    .map((b) => {
      const bStart = DateTime.fromFormat(
        `${params.targetDate} ${b.startTime}`,
        "yyyy-MM-dd HH:mm",
        { zone: params.hostTimezone }
      );
      const bEnd = DateTime.fromFormat(
        `${params.targetDate} ${b.endTime}`,
        "yyyy-MM-dd HH:mm",
        { zone: params.hostTimezone }
      );
      return bStart.isValid && bEnd.isValid && bEnd > bStart
        ? { startMs: bStart.toMillis(), endMs: bEnd.toMillis() }
        : null;
    })
    .filter((v): v is { startMs: number; endMs: number } => v !== null);

  const bufferMs = params.bufferMinutes * 60_000;
  const bookingWindows = params.existingBookings.map((b) => ({
    startMs: b.startTime.getTime() - bufferMs,
    endMs: b.endTime.getTime() + bufferMs,
  }));

  const minNoticeCutoffMs = nowDt.toMillis() + params.minNoticeMinutes * 60_000;

  // Clean step cadence: 30m when duration aligns with 30m and no buffer; otherwise 15m (or smaller for sub-15m)
  const stepMinutes =
    params.durationMinutes % 30 === 0 && params.bufferMinutes === 0
      ? 30
      : params.durationMinutes % 15 === 0
        ? 15
        : Math.min(15, params.durationMinutes);

  const slots: CalculatedSlot[] = [];
  let cursor = workStart;
  const workEndMs = workEnd.toMillis();

  while (cursor.plus({ minutes: params.durationMinutes }).toMillis() <= workEndMs) {
    const slotEnd = cursor.plus({ minutes: params.durationMinutes });
    const slotStartMs = cursor.toMillis();
    const slotEndMs = slotEnd.toMillis();

    const meetsMinNotice = slotStartMs >= minNoticeCutoffMs;
    const hitsBreak = breakIntervals.some((brk) =>
      overlaps(slotStartMs, slotEndMs, brk.startMs, brk.endMs)
    );
    const hitsBooking = bookingWindows.some((bk) =>
      overlaps(slotStartMs, slotEndMs, bk.startMs, bk.endMs)
    );

    if (meetsMinNotice && !hitsBreak && !hitsBooking) {
      slots.push({
        startTimeUtc: cursor.toUTC().toISO()!,
        endTimeUtc: slotEnd.toUTC().toISO()!,
        time24HostTz: cursor.toFormat("HH:mm"),
        labelHostTz: cursor.toFormat("h:mm a"),
      });
    }

    cursor = cursor.plus({ minutes: stepMinutes });
  }

  return {
    date: params.targetDate,
    hostTimezone: params.hostTimezone,
    unavailableReason: null,
    slots,
  };
}
