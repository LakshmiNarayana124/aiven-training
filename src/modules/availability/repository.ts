import { BookingStatus } from "@prisma/client";
import { prisma } from "@/infrastructure/postgres/prisma";

export const availabilityRepository = {
  async getHostConfiguration(hostId: string) {
    const [profile, rules, breaks, unavailableDates] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { userId: hostId },
        select: {
          timezone: true,
          defaultDurationMinutes: true,
          bufferMinutes: true,
          minNoticeMinutes: true,
          maxAdvanceDays: true,
        },
      }),
      prisma.availabilityRule.findMany({
        where: { hostId },
        orderBy: { dayOfWeek: "asc" },
      }),
      prisma.availabilityBreak.findMany({
        where: { hostId },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.unavailableDate.findMany({
        where: { hostId },
        orderBy: { date: "asc" },
      }),
    ]);

    return {
      profile,
      rules,
      breaks,
      unavailableDates,
    };
  },

  async replaceRulesAndPolicy(
    hostId: string,
    data: {
      rules: Array<{
        dayOfWeek: number;
        isEnabled: boolean;
        startTime: string;
        endTime: string;
      }>;
      defaultDurationMinutes: number;
      bufferMinutes: number;
      minNoticeMinutes: number;
      maxAdvanceDays: number;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.userProfile.update({
        where: { userId: hostId },
        data: {
          defaultDurationMinutes: data.defaultDurationMinutes,
          bufferMinutes: data.bufferMinutes,
          minNoticeMinutes: data.minNoticeMinutes,
          maxAdvanceDays: data.maxAdvanceDays,
        },
      });

      for (const rule of data.rules) {
        await tx.availabilityRule.upsert({
          where: {
            hostId_dayOfWeek: {
              hostId,
              dayOfWeek: rule.dayOfWeek,
            },
          },
          update: {
            isEnabled: rule.isEnabled,
            startTime: rule.startTime,
            endTime: rule.endTime,
          },
          create: {
            hostId,
            dayOfWeek: rule.dayOfWeek,
            isEnabled: rule.isEnabled,
            startTime: rule.startTime,
            endTime: rule.endTime,
          },
        });
      }
    });
  },

  async createBreak(data: {
    hostId: string;
    dayOfWeek: number | null;
    startTime: string;
    endTime: string;
    label: string | null;
  }) {
    return prisma.availabilityBreak.create({ data });
  },

  async findBreakById(id: string) {
    return prisma.availabilityBreak.findUnique({ where: { id } });
  },

  async deleteBreak(id: string) {
    return prisma.availabilityBreak.delete({ where: { id } });
  },

  async upsertUnavailableDate(data: {
    hostId: string;
    date: string;
    reason: string | null;
  }) {
    return prisma.unavailableDate.upsert({
      where: {
        hostId_date: {
          hostId: data.hostId,
          date: data.date,
        },
      },
      update: { reason: data.reason },
      create: data,
    });
  },

  async findUnavailableDateById(id: string) {
    return prisma.unavailableDate.findUnique({ where: { id } });
  },

  async deleteUnavailableDate(id: string) {
    return prisma.unavailableDate.delete({ where: { id } });
  },

  async findActiveBookingsInRange(hostId: string, rangeStart: Date, rangeEnd: Date) {
    return prisma.booking.findMany({
      where: {
        hostId,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        startTime: { lt: rangeEnd },
        endTime: { gt: rangeStart },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
      },
    });
  },
};
