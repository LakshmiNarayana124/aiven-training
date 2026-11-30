import {
  ConflictError,
  UnauthorizedError,
} from "@/shared/errors/app-error";
import { sanitizePlainText } from "@/shared/utils/sanitize";
import { authRepository } from "./repository";
import { hashPassword, verifyPassword } from "./password";
import {
  clearSessionCookie,
  getSessionFromCookies,
  setSessionCookie,
} from "./session";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "./validation";

export interface AuthenticatedHost {
  id: string;
  email: string;
  profile: {
    id: string;
    fullName: string;
    username: string;
    profileImage: string | null;
    bio: string | null;
    timezone: string;
    defaultDurationMinutes: number;
    bufferMinutes: number;
    minNoticeMinutes: number;
    maxAdvanceDays: number;
  };
}

export const authService = {
  async registerHost(rawInput: unknown): Promise<AuthenticatedHost> {
    const input = registerSchema.parse(rawInput);

    const existingEmail = await authRepository.findUserByEmail(input.email);
    if (existingEmail) {
      throw new ConflictError("An account with this email already exists.");
    }

    const existingUsername = await authRepository.findProfileByUsername(
      input.username
    );
    if (existingUsername) {
      throw new ConflictError("This booking username is already taken.");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await authRepository.createHostAccount({
      email: input.email,
      passwordHash,
      fullName: sanitizePlainText(input.fullName, 100),
      username: input.username,
      timezone: input.timezone,
    });

    if (!user.profile) {
      throw new Error("Host profile creation failed unexpectedly.");
    }

    await setSessionCookie({ userId: user.id, email: user.email });

    return {
      id: user.id,
      email: user.email,
      profile: user.profile,
    };
  },

  async loginHost(rawInput: unknown): Promise<AuthenticatedHost> {
    const input = loginSchema.parse(rawInput);
    const user = await authRepository.findUserByEmail(input.email);

    if (!user || !user.isActive || !user.profile) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    await setSessionCookie({ userId: user.id, email: user.email });

    return {
      id: user.id,
      email: user.email,
      profile: user.profile,
    };
  },

  async logoutHost(): Promise<void> {
    await clearSessionCookie();
  },

  async getCurrentHost(): Promise<AuthenticatedHost | null> {
    const session = await getSessionFromCookies();
    if (!session) {
      return null;
    }

    const user = await authRepository.findUserById(session.userId);
    if (!user || !user.isActive || !user.profile) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      profile: user.profile,
    };
  },

  async requireCurrentHost(): Promise<AuthenticatedHost> {
    const host = await this.getCurrentHost();
    if (!host) {
      throw new UnauthorizedError("Authentication required.");
    }
    return host;
  },

  async changePassword(userId: string, rawInput: unknown): Promise<void> {
    const input = changePasswordSchema.parse(rawInput);
    const user = await authRepository.findUserById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError("Account not found.");
    }

    const matches = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError("Current password is incorrect.");
    }

    const newHash = await hashPassword(input.newPassword);
    await authRepository.updatePasswordHash(userId, newHash);
  },
};
