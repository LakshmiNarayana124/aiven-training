import {
  ConflictError,
  NotFoundError,
} from "@/shared/errors/app-error";
import {
  sanitizeOptionalText,
  sanitizePlainText,
} from "@/shared/utils/sanitize";
import {
  valkeyDelete,
  valkeyDeleteByPattern,
  valkeyGetJson,
  valkeySetJson,
} from "@/infrastructure/valkey/client";
import { VALKEY_TTLS, valkeyKeys } from "@/infrastructure/valkey/keys";
import { usersRepository } from "./repository";
import {
  updateProfileSchema,
  updateSchedulingPolicySchema,
} from "./validation";

export interface PublicHostProfile {
  hostId: string;
  fullName: string;
  username: string;
  profileImage: string | null;
  bio: string | null;
  timezone: string;
  defaultDurationMinutes: number;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
}

export const usersService = {
  async getHostProfile(userId: string) {
    const profile = await usersRepository.findProfileByUserId(userId);
    if (!profile || !profile.user.isActive) {
      throw new NotFoundError("Host profile not found.");
    }
    return profile;
  },

  async getPublicProfileByUsername(
    username: string
  ): Promise<PublicHostProfile> {
    const normalized = username.trim().toLowerCase();
    const cacheKey = valkeyKeys.profileByUsername(normalized);

    const cached = await valkeyGetJson<PublicHostProfile>(cacheKey);
    if (cached) {
      return cached;
    }

    const record = await usersRepository.findPublicProfileByUsername(normalized);
    if (!record || !record.user.isActive) {
      throw new NotFoundError("Host booking page not found.");
    }

    const publicProfile: PublicHostProfile = {
      hostId: record.userId,
      fullName: record.fullName,
      username: record.username,
      profileImage: record.profileImage,
      bio: record.bio,
      timezone: record.timezone,
      defaultDurationMinutes: record.defaultDurationMinutes,
      bufferMinutes: record.bufferMinutes,
      minNoticeMinutes: record.minNoticeMinutes,
      maxAdvanceDays: record.maxAdvanceDays,
    };

    await valkeySetJson(cacheKey, publicProfile, VALKEY_TTLS.PROFILE_SECONDS);
    return publicProfile;
  },

  async updateProfile(userId: string, rawInput: unknown) {
    const input = updateProfileSchema.parse(rawInput);

    const current = await usersRepository.findProfileByUserId(userId);
    if (!current) {
      throw new NotFoundError("Profile not found.");
    }

    const existingOwner = await usersRepository.findUsernameOwner(input.username);
    if (existingOwner && existingOwner.userId !== userId) {
      throw new ConflictError("This booking username is already taken.");
    }

    const updated = await usersRepository.updateProfile(userId, {
      fullName: sanitizePlainText(input.fullName, 100),
      username: input.username,
      profileImage: input.profileImage ? input.profileImage.trim() : null,
      bio: sanitizeOptionalText(input.bio, 500),
      timezone: input.timezone,
    });

    // Invalidate old and new username profile caches, plus availability cache if timezone changed
    await valkeyDelete(valkeyKeys.profileByUsername(current.username));
    await valkeyDelete(valkeyKeys.profileByUsername(updated.username));
    if (current.timezone !== updated.timezone) {
      await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(userId));
    }

    return updated;
  },

  async updateSchedulingPolicy(userId: string, rawInput: unknown) {
    const input = updateSchedulingPolicySchema.parse(rawInput);
    const updated = await usersRepository.updateSchedulingPolicy(userId, input);
    await valkeyDelete(valkeyKeys.profileByUsername(updated.username));
    await valkeyDeleteByPattern(valkeyKeys.availabilityHostPattern(userId));
    return updated;
  },
};
