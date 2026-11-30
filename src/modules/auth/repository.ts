import { prisma } from "@/infrastructure/postgres/prisma";

export const authRepository = {
  async findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });
  },

  async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
  },

  async findProfileByUsername(username: string) {
    return prisma.userProfile.findUnique({
      where: { username },
    });
  },

  async createHostAccount(data: {
    email: string;
    passwordHash: string;
    fullName: string;
    username: string;
    timezone: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          isActive: true,
          profile: {
            create: {
              fullName: data.fullName,
              username: data.username,
              timezone: data.timezone,
              defaultDurationMinutes: 30,
              bufferMinutes: 10,
              minNoticeMinutes: 60,
              maxAdvanceDays: 60,
            },
          },
          availabilityRules: {
            createMany: {
              data: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
                dayOfWeek,
                isEnabled: dayOfWeek >= 1 && dayOfWeek <= 5,
                startTime: "09:00",
                endTime: "17:00",
              })),
            },
          },
          appointmentTypes: {
            create: {
              title: "30-Minute Intro Call",
              slug: "30-min-intro-call",
              description: "A quick 30-minute introductory video session.",
              durationMinutes: 30,
              meetingLocation: "Google Meet (link shared upon confirmation)",
              color: "#2563EB",
              isActive: true,
            },
          },
        },
        include: {
          profile: true,
        },
      });

      return user;
    });
  },

  async updatePasswordHash(userId: string, passwordHash: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  },

  async listPasskeys(userId: string) {
    return prisma.passkey.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  },

  async findPasskey(credentialID: string) {
    return prisma.passkey.findUnique({ where: { credentialID }, include: { user: { include: { profile: true } } } });
  },

  async createPasskey(data: { userId: string; credentialID: string; publicKey: Buffer; counter: number; transports: string[]; deviceType: string; backedUp: boolean; name: string }) {
    return prisma.passkey.create({
      data: { ...data, publicKey: new Uint8Array(data.publicKey) as Uint8Array<ArrayBuffer> },
    });
  },

  async updatePasskeyCounter(credentialID: string, counter: number) {
    return prisma.passkey.update({ where: { credentialID }, data: { counter, lastUsedAt: new Date() } });
  },

  async deletePasskey(userId: string, id: string) {
    return prisma.passkey.deleteMany({ where: { id, userId } });
  },
};
