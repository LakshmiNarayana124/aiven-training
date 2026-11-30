import {
  ActorType,
  BookingAction,
  BookingStatus,
  OutboxStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/infrastructure/postgres/prisma";

export const bookingsRepository = {
  async findByIdWithDetails(bookingId: string) {
    return prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        appointmentType: true,
        host: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
        history: {
          orderBy: { createdAt: "desc" },
        },
        notificationLogs: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
  },

  async findByReference(bookingReference: string) {
    return prisma.booking.findUnique({
      where: { bookingReference },
      include: {
        appointmentType: {
          select: {
            id: true,
            title: true,
            durationMinutes: true,
            meetingLocation: true,
            color: true,
          },
        },
        host: {
          select: {
            id: true,
            profile: {
              select: {
                fullName: true,
                username: true,
                timezone: true,
                profileImage: true,
              },
            },
          },
        },
      },
    });
  },

  async listByHost(
    hostId: string,
    filter: { status?: BookingStatus; search?: string }
  ) {
    const where: Prisma.BookingWhereInput = {
      hostId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.search
        ? {
            OR: [
              { guestName: { contains: filter.search, mode: "insensitive" } },
              { guestEmail: { contains: filter.search, mode: "insensitive" } },
              {
                bookingReference: {
                  contains: filter.search,
                  mode: "insensitive",
                },
              },
              {
                appointmentType: {
                  title: { contains: filter.search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    return prisma.booking.findMany({
      where,
      include: {
        appointmentType: {
          select: {
            id: true,
            title: true,
            durationMinutes: true,
            meetingLocation: true,
            color: true,
          },
        },
      },
      orderBy: { startTime: "desc" },
    });
  },

  async getDashboardMetrics(hostId: string) {
    const now = new Date();
    const [
      totalCount,
      upcomingCount,
      completedCount,
      cancelledCount,
      pendingCount,
      recentBookings,
    ] = await Promise.all([
      prisma.booking.count({ where: { hostId } }),
      prisma.booking.count({
        where: {
          hostId,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING] },
          startTime: { gte: now },
        },
      }),
      prisma.booking.count({
        where: { hostId, status: BookingStatus.COMPLETED },
      }),
      prisma.booking.count({
        where: { hostId, status: BookingStatus.CANCELLED },
      }),
      prisma.booking.count({
        where: { hostId, status: BookingStatus.PENDING },
      }),
      prisma.booking.findMany({
        where: { hostId },
        include: {
          appointmentType: {
            select: {
              id: true,
              title: true,
              durationMinutes: true,
              color: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);

    return {
      totalCount,
      upcomingCount,
      completedCount,
      cancelledCount,
      pendingCount,
      recentBookings,
    };
  },

  async createBookingWithOutbox(params: {
    bookingReference: string;
    hostId: string;
    appointmentTypeId: string;
    guestName: string;
    guestEmail: string;
    guestNotes: string | null;
    guestTimezone: string;
    startTime: Date;
    endTime: Date;
    bufferMinutes: number;
    lockKey: string;
    outboxBuilder: (bookingId: string) => {
      topic: string;
      eventType: string;
      eventVersion: number;
      payload: Prisma.InputJsonValue;
    };
  }) {
    return prisma.$transaction(async (tx) => {
      // Serialize all booking writes for a host. Date-scoped locks allow
      // overlapping appointments around midnight to race across two dates.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${params.lockKey}))`;

      const bufferMs = params.bufferMinutes * 60_000;
      const paddedStart = new Date(params.startTime.getTime() - bufferMs);
      const paddedEnd = new Date(params.endTime.getTime() + bufferMs);

      const conflict = await tx.booking.findFirst({
        where: {
          hostId: params.hostId,
          status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
          startTime: { lt: paddedEnd },
          endTime: { gt: paddedStart },
        },
        select: { id: true },
      });

      if (conflict) {
        return { conflict: true as const, booking: null };
      }

      const now = new Date();
      const booking = await tx.booking.create({
        data: {
          bookingReference: params.bookingReference,
          hostId: params.hostId,
          appointmentTypeId: params.appointmentTypeId,
          guestName: params.guestName,
          guestEmail: params.guestEmail,
          guestNotes: params.guestNotes,
          guestTimezone: params.guestTimezone,
          startTime: params.startTime,
          endTime: params.endTime,
          status: BookingStatus.CONFIRMED,
          confirmedAt: now,
        },
        include: {
          appointmentType: true,
        },
      });

      await tx.bookingHistory.create({
        data: {
          bookingId: booking.id,
          actorType: ActorType.GUEST,
          previousStatus: null,
          newStatus: BookingStatus.CONFIRMED,
          action: BookingAction.CREATED,
          note: "Confirmed via public booking link.",
        },
      });

      const outboxSpec = params.outboxBuilder(booking.id);
      await tx.outboxEvent.create({
        data: {
          aggregateType: "booking",
          aggregateId: booking.id,
          topic: outboxSpec.topic,
          eventType: outboxSpec.eventType,
          eventVersion: outboxSpec.eventVersion,
          payload: outboxSpec.payload,
          status: OutboxStatus.PENDING,
        },
      });

      return { conflict: false as const, booking };
    });
  },

  async updateStatusWithHistory(params: {
    bookingId: string;
    previousStatus: BookingStatus;
    newStatus: BookingStatus;
    action: BookingAction;
    actorId: string;
    note: string | null;
    confirmedAt?: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: params.bookingId },
        data: {
          status: params.newStatus,
          ...(params.confirmedAt ? { confirmedAt: params.confirmedAt } : {}),
        },
        include: { appointmentType: true },
      });

      await tx.bookingHistory.create({
        data: {
          bookingId: params.bookingId,
          actorType: ActorType.HOST,
          actorId: params.actorId,
          previousStatus: params.previousStatus,
          newStatus: params.newStatus,
          action: params.action,
          note: params.note,
        },
      });

      return updated;
    });
  },

  async cancelBookingWithOutbox(params: {
    bookingId: string;
    hostId: string;
    previousStatus: BookingStatus;
    reason: string | null;
    outbox: {
      topic: string;
      eventType: string;
      eventVersion: number;
      payload: Prisma.InputJsonValue;
    };
  }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: params.bookingId },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
          cancellationReason: params.reason,
        },
        include: { appointmentType: true },
      });

      await tx.bookingHistory.create({
        data: {
          bookingId: params.bookingId,
          actorType: ActorType.HOST,
          actorId: params.hostId,
          previousStatus: params.previousStatus,
          newStatus: BookingStatus.CANCELLED,
          action: BookingAction.CANCELLED,
          note: params.reason ?? "Cancelled by host.",
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: "booking",
          aggregateId: params.bookingId,
          topic: params.outbox.topic,
          eventType: params.outbox.eventType,
          eventVersion: params.outbox.eventVersion,
          payload: params.outbox.payload,
          status: OutboxStatus.PENDING,
        },
      });

      return updated;
    });
  },

  async rescheduleBooking(params: {
    bookingId: string;
    hostId: string;
    previousStatus: BookingStatus;
    previousStartTime: Date;
    previousEndTime: Date;
    newStartTime: Date;
    newEndTime: Date;
    bufferMinutes: number;
    lockKey: string;
    note: string | null;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${params.lockKey}))`;

      const bufferMs = params.bufferMinutes * 60_000;
      const paddedStart = new Date(params.newStartTime.getTime() - bufferMs);
      const paddedEnd = new Date(params.newEndTime.getTime() + bufferMs);

      const conflict = await tx.booking.findFirst({
        where: {
          id: { not: params.bookingId },
          hostId: params.hostId,
          status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
          startTime: { lt: paddedEnd },
          endTime: { gt: paddedStart },
        },
        select: { id: true },
      });

      if (conflict) {
        return { conflict: true as const, booking: null };
      }

      const updated = await tx.booking.update({
        where: { id: params.bookingId },
        data: {
          startTime: params.newStartTime,
          endTime: params.newEndTime,
          status: BookingStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
        include: { appointmentType: true },
      });

      await tx.bookingHistory.create({
        data: {
          bookingId: params.bookingId,
          actorType: ActorType.HOST,
          actorId: params.hostId,
          previousStatus: params.previousStatus,
          newStatus: BookingStatus.CONFIRMED,
          action: BookingAction.RESCHEDULED,
          note: params.note ?? "Rescheduled by host.",
          metadata: {
            previousStartTime: params.previousStartTime.toISOString(),
            previousEndTime: params.previousEndTime.toISOString(),
            newStartTime: params.newStartTime.toISOString(),
            newEndTime: params.newEndTime.toISOString(),
          },
        },
      });

      return { conflict: false as const, booking: updated };
    });
  },
};
