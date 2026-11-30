import { DateTime } from "luxon";
import {
  ForbiddenError,
  NotFoundError,
} from "@/shared/errors/app-error";
import { sanitizeOptionalText } from "@/shared/utils/sanitize";
import {
  valkeyDeleteByPattern,
  valkeyGetJson,
  valkeySetJson,
} from "@/infrastructure/valkey/client";
import { VALKEY_TTLS, valkeyKeys } from "@/infrastructure/valkey/keys";
import { appointmentsService } from "@/modules/appointments";
import { usersService } from "@/modules/users";
import { availabilityRepository } from "./repository";
import {
  calculateAvailableSlots,
  type SlotCalculationResult,
} from "./slot-calculator";
import {
  createBreakSchema,
  createUnavailableDateSchema,
  publicAvailabilityQuerySchema,
  updateAvailabilityConfigSchema,
} from "./validation";

export const availabilityService = {
  async getHostConfiguration(hostId: string) {
    const config = await availabilityRepository.getHostConfiguration(hostId);
    if (!config.profile) {
      throw new NotFoundError("Host profile not found.");
    }
    return config;
  },

  async updateAvailabilityConfiguration(hostId: string, rawInput: unknown) {
    const input = updateAvailabilityConfigSchema.parse(rawInput);
    await availabilityRepository.replaceRulesAndPolicy(hostId, input);
    await this.invalidateHostAvailabilityCache(hostId);
    return this.getHostConfiguration(hostId);
  },

  async addBreak(hostId: string, rawInput: unknown) {
    const input = createBreakSchema.parse(rawInput);
    const created = await availabilityRepository.createBreak({
      hostId,
      dayOfWeek: input.dayOfWeek ?? null,
      startTime: input.startTime,
      endTime: input.endTime,
      label: sanitizeOptionalText(input.label, 80),
    });
    await this.invalidateHostAvailabilityCache(hostId);
    return created;
  },

  async removeBreak(hostId: string, breakId: string) {
    const existing = await availabilityRepository.findBreakById(breakId);
    if (!existing) {
      throw new NotFoundError("Break period not found.");
    }
    if (existing.hostId !== hostId) {
      throw new ForbiddenError("You do not own this break period.");
    }
    await availabilityRepository.deleteBreak(breakId);
    await this.invalidateHostAvailabilityCache(hostId);
  },

  async addUnavailableDate(hostId: string, rawInput: unknown) {
    const input = createUnavailableDateSchema.parse(rawInput);
    const created = await availabilityRepository.upsertUnavailableDate({
      hostId,
      date: input.date,
      reason: sanitizeOptionalText(input.reason, 150),
    });
    await this.invalidateHostAvailabilityCache(hostId, input.date);
    return created;
  },

  async removeUnavailableDate(hostId: string, unavailableDateId: string) {
    const existing =
      await availabilityRepository.findUnavailableDateById(unavailableDateId);
    if (!existing) {
      throw new NotFoundError("Unavailable date entry not found.");
    }
    if (existing.hostId !== hostId) {
      throw new ForbiddenError("You do not own this unavailable date.");
    }
    await availabilityRepository.deleteUnavailableDate(unavailableDateId);
    await this.invalidateHostAvailabilityCache(hostId, existing.date);
  },

  async getPublicAvailabilityForDate(
    username: string,
    rawQuery: unknown
  ): Promise<SlotCalculationResult & { cached: boolean }> {
    const query = publicAvailabilityQuerySchema.parse(rawQuery);
    const hostProfile = await usersService.getPublicProfileByUsername(username);
    const appointmentType = await appointmentsService.getPublicAppointmentType(
      hostProfile.hostId,
      query.appointmentTypeId
    );

    const cacheKey = valkeyKeys.availability(
      hostProfile.hostId,
      query.date,
      appointmentType.id
    );

    const cached = await valkeyGetJson<SlotCalculationResult>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const result = await this.computeSlotsUncached({
      hostId: hostProfile.hostId,
      hostTimezone: hostProfile.timezone,
      date: query.date,
      durationMinutes: appointmentType.durationMinutes,
      bufferMinutes: hostProfile.bufferMinutes,
      minNoticeMinutes: hostProfile.minNoticeMinutes,
      maxAdvanceDays: hostProfile.maxAdvanceDays,
    });

    await valkeySetJson(cacheKey, result, VALKEY_TTLS.AVAILABILITY_SECONDS);
    return { ...result, cached: false };
  },

  async computeSlotsUncached(params: {
    hostId: string;
    hostTimezone: string;
    date: string;
    durationMinutes: number;
    bufferMinutes: number;
    minNoticeMinutes: number;
    maxAdvanceDays: number;
    excludeBookingId?: string;
  }): Promise<SlotCalculationResult> {
    const config = await availabilityRepository.getHostConfiguration(params.hostId);

    const dayStart = DateTime.fromFormat(params.date, "yyyy-MM-dd", {
      zone: params.hostTimezone,
    }).startOf("day");
    const dayEnd = dayStart.endOf("day");

    // Pad query window by bufferMinutes so adjacent-day midnight bookings are included
    const bufferPadMs = (params.bufferMinutes + 60) * 60_000;
    const rangeStart = new Date(dayStart.toUTC().toMillis() - bufferPadMs);
    const rangeEnd = new Date(dayEnd.toUTC().toMillis() + bufferPadMs);

    const activeBookings =
      await availabilityRepository.findActiveBookingsInRange(
        params.hostId,
        rangeStart,
        rangeEnd
      );

    const filteredBookings = params.excludeBookingId
      ? activeBookings.filter((b) => b.id !== params.excludeBookingId)
      : activeBookings;

    return calculateAvailableSlots({
      targetDate: params.date,
      hostTimezone: params.hostTimezone,
      durationMinutes: params.durationMinutes,
      bufferMinutes: params.bufferMinutes,
      minNoticeMinutes: params.minNoticeMinutes,
      maxAdvanceDays: params.maxAdvanceDays,
      rules: config.rules,
      breaks: config.breaks,
      unavailableDates: config.unavailableDates.map((d) => d.date),
      existingBookings: filteredBookings,
    });
  },

  async invalidateHostAvailabilityCache(hostId: string, date?: string) {
    await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(hostId, date));
  },
};
