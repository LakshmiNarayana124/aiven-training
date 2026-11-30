import crypto from "node:crypto";
import { DateTime } from "luxon";
import { BookingAction, BookingStatus, Prisma } from "@prisma/client";
import {
  buildAppointmentCancelledEvent,
  buildAppointmentCreatedEvent,
  EVENT_TOPICS,
} from "@/events/contracts";
import {
  acquireSlotLock,
  claimIdempotencyKey,
  getIdempotencyRecord,
  releaseIdempotencyKey,
  releaseSlotLock,
  storeIdempotencyResult,
} from "@/infrastructure/valkey/client";
import { appointmentsService } from "@/modules/appointments";
import { availabilityService } from "@/modules/availability";
import { usersService } from "@/modules/users";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/shared/errors/app-error";
import {
  generateBookingReference,
  sanitizeOptionalText,
  sanitizePlainText,
} from "@/shared/utils/sanitize";
import { utcDateToHostDateString } from "@/shared/utils/time";
import { bookingsRepository } from "./repository";
import {
  cancelBookingSchema,
  createPublicBookingSchema,
  listBookingsFilterSchema,
  rescheduleBookingSchema,
} from "./validation";

export interface PublicBookingConfirmation {
  id: string;
  bookingReference: string;
  status: BookingStatus;
  startTime: string;
  endTime: string;
  guestName: string;
  guestEmail: string;
  guestTimezone: string;
  appointmentType: {
    id: string;
    title: string;
    durationMinutes: number;
    meetingLocation: string;
    color: string;
  };
  host: {
    username: string;
    fullName: string;
    timezone: string;
  };
}

function isPgConflictError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2002";
  }
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("23P01") || msg.includes("bookings_no_overlap");
}

export const bookingsService = {
  async createPublicBooking(
    username: string,
    rawInput: unknown,
    idempotencyKey?: string | null
  ): Promise<{ booking: PublicBookingConfirmation; idempotentReplay: boolean }> {
    const input = createPublicBookingSchema.parse(rawInput);
    const normalizedIdempotencyKey = idempotencyKey?.trim() || null;
    const idempotencyScope = `booking:${username.toLowerCase()}`;

    if (normalizedIdempotencyKey) {
      const existing = await getIdempotencyRecord<PublicBookingConfirmation>(
        idempotencyScope,
        normalizedIdempotencyKey
      );
      if (existing?.status === "COMPLETED") {
        return { booking: existing.response, idempotentReplay: true };
      }
      if (existing?.status === "PENDING") {
        throw new ConflictError(
          "This booking request is already being processed."
        );
      }

      const claimed = await claimIdempotencyKey(
        idempotencyScope,
        normalizedIdempotencyKey
      );
      if (!claimed) {
        throw new ConflictError(
          "Duplicate booking request detected. Please wait a moment."
        );
      }
    }

    let slotLock: Awaited<ReturnType<typeof acquireSlotLock>> | null = null;

    try {
      const hostProfile = await usersService.getPublicProfileByUsername(username);
      const appointmentType = await appointmentsService.getPublicAppointmentType(
        hostProfile.hostId,
        input.appointmentTypeId
      );

      const startDtUtc = DateTime.fromISO(input.startTime, { zone: "utc" });
      if (!startDtUtc.isValid) {
        throw new ValidationError("Invalid start time.");
      }
      const endDtUtc = startDtUtc.plus({
        minutes: appointmentType.durationMinutes,
      });

      const hostLocal = startDtUtc.setZone(hostProfile.timezone);
      const targetDateStr = hostLocal.toFormat("yyyy-MM-dd");
      const time24HostTz = hostLocal.toFormat("HH:mm");

      // Recompute uncached slots against PostgreSQL truth before locking
      const availability = await availabilityService.computeSlotsUncached({
        hostId: hostProfile.hostId,
        hostTimezone: hostProfile.timezone,
        date: targetDateStr,
        durationMinutes: appointmentType.durationMinutes,
        bufferMinutes: hostProfile.bufferMinutes,
        minNoticeMinutes: hostProfile.minNoticeMinutes,
        maxAdvanceDays: hostProfile.maxAdvanceDays,
      });

      const requestedIso = startDtUtc.toISO()!;
      const matchingSlot = availability.slots.find(
        (slot) =>
          DateTime.fromISO(slot.startTimeUtc).toMillis() ===
          startDtUtc.toMillis()
      );

      if (!matchingSlot) {
        throw new ConflictError(
          availability.unavailableReason ??
            "Selected time slot is no longer available. Please choose another time."
        );
      }

      slotLock = await acquireSlotLock(
        hostProfile.hostId,
        targetDateStr,
        time24HostTz
      );

      if (!slotLock.acquired) {
        throw new ConflictError(
          "Another guest is currently completing a booking for this time slot. Please choose another time."
        );
      }

      const bookingReference = generateBookingReference();
      const startTimeDate = startDtUtc.toJSDate();
      const endTimeDate = endDtUtc.toJSDate();

      let result;
      try {
        result = await bookingsRepository.createBookingWithOutbox({
          bookingReference,
          hostId: hostProfile.hostId,
          appointmentTypeId: appointmentType.id,
          guestName: sanitizePlainText(input.guestName, 120),
          guestEmail: input.guestEmail,
          guestNotes: sanitizeOptionalText(input.guestNotes, 1000),
          guestTimezone: input.guestTimezone,
          startTime: startTimeDate,
          endTime: endTimeDate,
          bufferMinutes: hostProfile.bufferMinutes,
          lockKey: hostProfile.hostId,
          outboxBuilder: (bookingId) => {
            const eventId = crypto.randomUUID();
            const event = buildAppointmentCreatedEvent({
              eventId,
              bookingId,
              hostId: hostProfile.hostId,
              guestEmail: input.guestEmail,
              appointmentTypeId: appointmentType.id,
              startTime: requestedIso,
              endTime: endDtUtc.toISO()!,
            });
            return {
              topic: EVENT_TOPICS.APPOINTMENT_CREATED,
              eventType: event.eventType,
              eventVersion: event.eventVersion,
              payload: event as unknown as Prisma.InputJsonValue,
            };
          },
        });
      } catch (err) {
        if (isPgConflictError(err)) {
          throw new ConflictError(
            "This time slot was just reserved by another guest."
          );
        }
        throw err;
      }

      if (result.conflict || !result.booking) {
        throw new ConflictError(
          "This time slot is no longer available due to a conflicting booking."
        );
      }

      await availabilityService.invalidateHostAvailabilityCache(
        hostProfile.hostId,
        targetDateStr
      );

      const confirmation: PublicBookingConfirmation = {
        id: result.booking.id,
        bookingReference: result.booking.bookingReference,
        status: result.booking.status,
        startTime: result.booking.startTime.toISOString(),
        endTime: result.booking.endTime.toISOString(),
        guestName: result.booking.guestName,
        guestEmail: result.booking.guestEmail,
        guestTimezone: result.booking.guestTimezone,
        appointmentType: {
          id: appointmentType.id,
          title: appointmentType.title,
          durationMinutes: appointmentType.durationMinutes,
          meetingLocation: appointmentType.meetingLocation,
          color: appointmentType.color,
        },
        host: {
          username: hostProfile.username,
          fullName: hostProfile.fullName,
          timezone: hostProfile.timezone,
        },
      };

      if (normalizedIdempotencyKey) {
        await storeIdempotencyResult(
          idempotencyScope,
          normalizedIdempotencyKey,
          confirmation
        );
      }

      return { booking: confirmation, idempotentReplay: false };
    } catch (error) {
      if (normalizedIdempotencyKey) {
        await releaseIdempotencyKey(idempotencyScope, normalizedIdempotencyKey);
      }
      throw error;
    } finally {
      if (slotLock) {
        await releaseSlotLock(slotLock);
      }
    }
  },

  async getPublicBookingConfirmation(username: string, reference: string) {
    const booking = await bookingsRepository.findByReference(reference);
    if (
      !booking ||
      !booking.host.profile ||
      booking.host.profile.username.toLowerCase() !== username.toLowerCase()
    ) {
      throw new NotFoundError("Booking confirmation not found.");
    }
    return booking;
  },

  async getDashboardSummary(hostId: string) {
    return bookingsRepository.getDashboardMetrics(hostId);
  },

  async listHostBookings(hostId: string, rawFilter?: unknown) {
    const parsed = listBookingsFilterSchema.parse(rawFilter ?? {});
    return bookingsRepository.listByHost(hostId, {
      status: parsed.status === "ALL" ? undefined : parsed.status,
      search: parsed.search,
    });
  },

  async getHostBookingDetails(hostId: string, bookingId: string) {
    const booking = await bookingsRepository.findByIdWithDetails(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking not found.");
    }
    if (booking.hostId !== hostId) {
      throw new ForbiddenError("You do not have access to this booking.");
    }
    return booking;
  },

  async confirmBooking(hostId: string, bookingId: string) {
    const booking = await this.getHostBookingDetails(hostId, bookingId);
    if (booking.status === BookingStatus.CONFIRMED) {
      return booking;
    }
    if (booking.status !== BookingStatus.PENDING) {
      throw new ConflictError(
        `Only pending bookings can be confirmed (current status: ${booking.status}).`
      );
    }

    return bookingsRepository.updateStatusWithHistory({
      bookingId: booking.id,
      previousStatus: booking.status,
      newStatus: BookingStatus.CONFIRMED,
      action: BookingAction.CONFIRMED,
      actorId: hostId,
      note: "Confirmed by host.",
      confirmedAt: new Date(),
    });
  },

  async completeBooking(hostId: string, bookingId: string) {
    const booking = await this.getHostBookingDetails(hostId, bookingId);
    if (booking.status === BookingStatus.COMPLETED) {
      return booking;
    }
    if (booking.status === BookingStatus.CANCELLED) {
      throw new ConflictError("Cancelled bookings cannot be marked completed.");
    }

    return bookingsRepository.updateStatusWithHistory({
      bookingId: booking.id,
      previousStatus: booking.status,
      newStatus: BookingStatus.COMPLETED,
      action: BookingAction.COMPLETED,
      actorId: hostId,
      note: "Marked completed by host.",
    });
  },

  async cancelBooking(hostId: string, bookingId: string, rawInput?: unknown) {
    const input = cancelBookingSchema.parse(rawInput ?? {});
    const booking = await this.getHostBookingDetails(hostId, bookingId);

    if (booking.status === BookingStatus.CANCELLED) {
      return booking;
    }
    if (booking.status === BookingStatus.COMPLETED) {
      throw new ConflictError("Completed bookings cannot be cancelled.");
    }

    const reason = sanitizeOptionalText(input.reason, 500);
    const eventId = crypto.randomUUID();
    const cancelEvent = buildAppointmentCancelledEvent({
      eventId,
      bookingId: booking.id,
      hostId: booking.hostId,
      guestEmail: booking.guestEmail,
      appointmentTypeId: booking.appointmentTypeId,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      cancelledBy: "HOST",
      reason,
    });

    const updated = await bookingsRepository.cancelBookingWithOutbox({
      bookingId: booking.id,
      hostId,
      previousStatus: booking.status,
      reason,
      outbox: {
        topic: EVENT_TOPICS.APPOINTMENT_CANCELLED,
        eventType: cancelEvent.eventType,
        eventVersion: cancelEvent.eventVersion,
        payload: cancelEvent as unknown as Prisma.InputJsonValue,
      },
    });

    const hostTimezone = booking.host.profile?.timezone ?? "UTC";
    const dateStr = utcDateToHostDateString(booking.startTime, hostTimezone);
    await availabilityService.invalidateHostAvailabilityCache(hostId, dateStr);

    return updated;
  },

  async rescheduleBooking(hostId: string, bookingId: string, rawInput: unknown) {
    const input = rescheduleBookingSchema.parse(rawInput);
    const booking = await this.getHostBookingDetails(hostId, bookingId);

    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.COMPLETED
    ) {
      throw new ConflictError(
        `Cannot reschedule a ${booking.status.toLowerCase()} booking.`
      );
    }

    const hostProfile = booking.host.profile;
    if (!hostProfile) {
      throw new NotFoundError("Host profile not found.");
    }

    const newStartUtc = DateTime.fromISO(input.startTime, { zone: "utc" });
    if (!newStartUtc.isValid) {
      throw new ValidationError("Invalid rescheduled start time.");
    }
    const newEndUtc = newStartUtc.plus({
      minutes: booking.appointmentType.durationMinutes,
    });

    const newHostLocal = newStartUtc.setZone(hostProfile.timezone);
    const newDateStr = newHostLocal.toFormat("yyyy-MM-dd");
    const newTime24 = newHostLocal.toFormat("HH:mm");

    const availability = await availabilityService.computeSlotsUncached({
      hostId,
      hostTimezone: hostProfile.timezone,
      date: newDateStr,
      durationMinutes: booking.appointmentType.durationMinutes,
      bufferMinutes: hostProfile.bufferMinutes,
      minNoticeMinutes: 0, // Host may reschedule flexibly on short notice
      maxAdvanceDays: hostProfile.maxAdvanceDays,
      excludeBookingId: booking.id,
    });

    const matchingSlot = availability.slots.find(
      (s) => DateTime.fromISO(s.startTimeUtc).toMillis() === newStartUtc.toMillis()
    );

    if (!matchingSlot) {
      throw new ConflictError(
        availability.unavailableReason ??
          "Target time slot conflicts with working hours, breaks, or another booking."
      );
    }

    const lock = await acquireSlotLock(hostId, newDateStr, newTime24);
    if (!lock.acquired) {
      throw new ConflictError(
        "Target slot is currently locked by another reservation."
      );
    }

    try {
      const oldDateStr = utcDateToHostDateString(
        booking.startTime,
        hostProfile.timezone
      );

      const res = await bookingsRepository.rescheduleBooking({
        bookingId: booking.id,
        hostId,
        previousStatus: booking.status,
        previousStartTime: booking.startTime,
        previousEndTime: booking.endTime,
        newStartTime: newStartUtc.toJSDate(),
        newEndTime: newEndUtc.toJSDate(),
        bufferMinutes: hostProfile.bufferMinutes,
        lockKey: hostId,
        note: sanitizeOptionalText(input.note, 500),
      });

      if (res.conflict || !res.booking) {
        throw new ConflictError("Target time slot is no longer available.");
      }

      await availabilityService.invalidateHostAvailabilityCache(hostId, oldDateStr);
      if (newDateStr !== oldDateStr) {
        await availabilityService.invalidateHostAvailabilityCache(
          hostId,
          newDateStr
        );
      }

      return res.booking;
    } finally {
      await releaseSlotLock(lock);
    }
  },
};
