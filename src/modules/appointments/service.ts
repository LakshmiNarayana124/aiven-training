import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/shared/errors/app-error";
import {
  sanitizeOptionalText,
  sanitizePlainText,
  slugify,
} from "@/shared/utils/sanitize";
import { valkeyDeleteByPattern } from "@/infrastructure/valkey/client";
import { valkeyKeys } from "@/infrastructure/valkey/keys";
import { appointmentsRepository } from "./repository";
import {
  createAppointmentTypeSchema,
  updateAppointmentTypeSchema,
} from "./validation";

async function ensureUniqueSlug(
  hostId: string,
  title: string,
  excludeId?: string
): Promise<string> {
  const base = slugify(title) || "session";
  let candidate = base;
  let counter = 2;

  while (true) {
    const existing = await appointmentsRepository.findByHostAndSlug(
      hostId,
      candidate
    );
    if (!existing || existing.id === excludeId) {
      return candidate;
    }
    candidate = `${base}-${counter}`;
    counter++;
  }
}

export const appointmentsService = {
  async listHostAppointmentTypes(hostId: string) {
    return appointmentsRepository.listByHost(hostId, false);
  },

  async listPublicAppointmentTypes(hostId: string) {
    return appointmentsRepository.listByHost(hostId, true);
  },

  async getPublicAppointmentType(hostId: string, appointmentTypeId: string) {
    const item = await appointmentsRepository.findById(appointmentTypeId);
    if (!item || item.hostId !== hostId || !item.isActive) {
      throw new NotFoundError("Appointment type is not available.");
    }
    return item;
  },

  async createAppointmentType(hostId: string, rawInput: unknown) {
    const input = createAppointmentTypeSchema.parse(rawInput);
    const cleanTitle = sanitizePlainText(input.title, 100);
    const slug = await ensureUniqueSlug(hostId, cleanTitle);

    const created = await appointmentsRepository.create({
      hostId,
      title: cleanTitle,
      slug,
      description: sanitizeOptionalText(input.description, 600),
      durationMinutes: input.durationMinutes,
      meetingLocation: sanitizePlainText(input.meetingLocation, 300),
      color: input.color,
      isActive: input.isActive,
    });

    await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(hostId));
    return created;
  },

  async updateAppointmentType(
    hostId: string,
    appointmentTypeId: string,
    rawInput: unknown
  ) {
    const existing = await appointmentsRepository.findById(appointmentTypeId);
    if (!existing) {
      throw new NotFoundError("Appointment type not found.");
    }
    if (existing.hostId !== hostId) {
      throw new ForbiddenError("You do not own this appointment type.");
    }

    const input = updateAppointmentTypeSchema.parse(rawInput);
    const nextTitle =
      input.title !== undefined
        ? sanitizePlainText(input.title, 100)
        : existing.title;
    const nextSlug =
      input.title !== undefined
        ? await ensureUniqueSlug(hostId, nextTitle, existing.id)
        : existing.slug;

    const updated = await appointmentsRepository.update(existing.id, {
      title: nextTitle,
      slug: nextSlug,
      description:
        input.description !== undefined
          ? sanitizeOptionalText(input.description, 600)
          : undefined,
      durationMinutes: input.durationMinutes,
      meetingLocation:
        input.meetingLocation !== undefined
          ? sanitizePlainText(input.meetingLocation, 300)
          : undefined,
      color: input.color,
      isActive: input.isActive,
    });

    await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(hostId));
    return updated;
  },

  async deleteAppointmentType(hostId: string, appointmentTypeId: string) {
    const existing = await appointmentsRepository.findById(appointmentTypeId);
    if (!existing) {
      throw new NotFoundError("Appointment type not found.");
    }
    if (existing.hostId !== hostId) {
      throw new ForbiddenError("You do not own this appointment type.");
    }

    const bookingCount = await appointmentsRepository.countBookings(existing.id);
    if (bookingCount > 0) {
      throw new ConflictError(
        "This appointment type has existing bookings. Deactivate it instead of deleting."
      );
    }

    await appointmentsRepository.delete(existing.id);
    await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(hostId));
  },
};
