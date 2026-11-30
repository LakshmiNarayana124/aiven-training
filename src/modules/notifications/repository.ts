import {
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/infrastructure/postgres/prisma";

export const notificationsRepository = {
  async findByEventId(eventId: string) {
    return prisma.notificationLog.findUnique({
      where: { eventId },
    });
  },

  async findBookingContext(bookingId: string) {
    return prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        appointmentType: true,
        host: {
          select: {
            email: true,
            profile: {
              select: {
                fullName: true,
                username: true,
                timezone: true,
              },
            },
          },
        },
      },
    });
  },

  async createOrGetPendingLog(data: {
    bookingId: string;
    eventId: string;
    eventType: string;
    recipientEmail: string;
    channel: NotificationChannel;
    subject: string;
    payload: Prisma.InputJsonValue;
  }) {
    return prisma.notificationLog.upsert({
      where: { eventId: data.eventId },
      update: {},
      create: {
        bookingId: data.bookingId,
        eventId: data.eventId,
        eventType: data.eventType,
        recipientEmail: data.recipientEmail,
        channel: data.channel,
        status: NotificationStatus.PENDING,
        subject: data.subject,
        payload: data.payload,
      },
    });
  },

  async markSent(id: string, channel: NotificationChannel) {
    return prisma.notificationLog.update({
      where: { id },
      data: {
        channel,
        status: NotificationStatus.SENT,
        attempts: { increment: 1 },
        sentAt: new Date(),
        lastError: null,
      },
    });
  },

  async markFailed(id: string, errorMessage: string) {
    return prisma.notificationLog.update({
      where: { id },
      data: {
        status: NotificationStatus.FAILED,
        attempts: { increment: 1 },
        lastError: errorMessage.slice(0, 1000),
      },
    });
  },
};
