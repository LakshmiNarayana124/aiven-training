import { prisma } from "@/infrastructure/postgres/prisma";

export const usersRepository = {
  async findProfileByUserId(userId: string) {
    return prisma.userProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
    });
  },

  async findPublicProfileByUsername(username: string) {
    return prisma.userProfile.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        user: {
          select: {
            id: true,
            isActive: true,
          },
        },
      },
    });
  },

  async findUsernameOwner(username: string) {
    return prisma.userProfile.findUnique({
      where: { username: username.toLowerCase() },
      select: { userId: true },
    });
  },

  async updateProfile(
    userId: string,
    data: {
      fullName: string;
      username: string;
      profileImage: string | null;
      bio: string | null;
      timezone: string;
    }
  ) {
    return prisma.userProfile.update({
      where: { userId },
      data,
    });
  },

  async updateSchedulingPolicy(
    userId: string,
    data: {
      defaultDurationMinutes: number;
      bufferMinutes: number;
      minNoticeMinutes: number;
      maxAdvanceDays: number;
    }
  ) {
    return prisma.userProfile.update({
      where: { userId },
      data,
    });
  },
};
