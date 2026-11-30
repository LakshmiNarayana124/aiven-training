import {
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from "@prisma/client";
import { getSmtpConfig } from "@/config/env";
import type { SchedulaKafkaEvent } from "@/events/contracts";
import { logger } from "@/shared/utils/logger";
import { formatDateTimeInZone } from "@/shared/utils/time";
import { deliverNotificationEmail } from "./mailer";
import { notificationsRepository } from "./repository";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildEmailContent(
  event: SchedulaKafkaEvent,
  context: NonNullable<
    Awaited<ReturnType<typeof notificationsRepository.findBookingContext>>
  >
) {
  const hostName = context.host.profile?.fullName ?? "Your Host";
  const hostTimezone = context.host.profile?.timezone ?? "UTC";
  const guestTime = formatDateTimeInZone(
    context.startTime,
    context.guestTimezone
  );
  const hostTime = formatDateTimeInZone(context.startTime, hostTimezone);

  if (event.eventType === "appointment.created") {
    const subject = `Confirmed: ${context.appointmentType.title} with ${hostName} (${context.bookingReference})`;
    const text = [
      `Hi ${context.guestName},`,
      ``,
      `Your appointment with ${hostName} is confirmed.`,
      ``,
      `Reference: ${context.bookingReference}`,
      `Session: ${context.appointmentType.title} (${context.appointmentType.durationMinutes} min)`,
      `When (${context.guestTimezone}): ${guestTime}`,
      `Host time (${hostTimezone}): ${hostTime}`,
      `Location: ${context.appointmentType.meetingLocation}`,
      ``,
      `Thank you for scheduling with Schedula.`,
    ].join("\n");

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #09090b; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 12px;">
        <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #2563eb; font-weight: 600; margin: 0 0 8px;">Appointment Confirmed</p>
        <h2 style="margin: 0 0 16px; font-size: 20px;">${escapeHtml(context.appointmentType.title)}</h2>
        <p style="margin: 0 0 16px; color: #3f3f46;">Hi ${escapeHtml(context.guestName)}, your session with <strong>${escapeHtml(hostName)}</strong> is scheduled.</p>
        <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
          <p style="margin: 0 0 8px;"><strong>Reference:</strong> ${escapeHtml(context.bookingReference)}</p>
          <p style="margin: 0 0 8px;"><strong>Date &amp; Time (${escapeHtml(context.guestTimezone)}):</strong> ${escapeHtml(guestTime)}</p>
          <p style="margin: 0 0 8px;"><strong>Duration:</strong> ${context.appointmentType.durationMinutes} minutes</p>
          <p style="margin: 0;"><strong>Location:</strong> ${escapeHtml(context.appointmentType.meetingLocation)}</p>
        </div>
        <p style="margin: 0; font-size: 12px; color: #71717a;">Sent by Schedula</p>
      </div>
    `.trim();

    return { subject, text, html };
  }

  const reason = event.data.reason ?? context.cancellationReason;
  const subject = `Cancelled: ${context.appointmentType.title} with ${hostName} (${context.bookingReference})`;
  const text = [
    `Hi ${context.guestName},`,
    ``,
    `Your appointment with ${hostName} has been cancelled.`,
    ``,
    `Reference: ${context.bookingReference}`,
    `Session: ${context.appointmentType.title}`,
    `Originally scheduled (${context.guestTimezone}): ${guestTime}`,
    ...(reason ? [`Reason: ${reason}`] : []),
    ``,
    `You can select a new time from the host's booking page if needed.`,
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #09090b; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 12px;">
      <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #dc2626; font-weight: 600; margin: 0 0 8px;">Appointment Cancelled</p>
      <h2 style="margin: 0 0 16px; font-size: 20px;">${escapeHtml(context.appointmentType.title)}</h2>
      <p style="margin: 0 0 16px; color: #3f3f46;">Hi ${escapeHtml(context.guestName)}, your session with <strong>${escapeHtml(hostName)}</strong> was cancelled.</p>
      <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
        <p style="margin: 0 0 8px;"><strong>Reference:</strong> ${escapeHtml(context.bookingReference)}</p>
        <p style="margin: 0 0 8px;"><strong>Original Time (${escapeHtml(context.guestTimezone)}):</strong> ${escapeHtml(guestTime)}</p>
        ${reason ? `<p style="margin: 0;"><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""}
      </div>
      <p style="margin: 0; font-size: 12px; color: #71717a;">Sent by Schedula</p>
    </div>
  `.trim();

  return { subject, text, html };
}

export const notificationService = {
  async processBookingNotificationEvent(
    event: SchedulaKafkaEvent
  ): Promise<{ processed: boolean; duplicate: boolean }> {
    // Idempotency guard against duplicate Kafka deliveries
    const existing = await notificationsRepository.findByEventId(event.eventId);
    if (existing && existing.status === NotificationStatus.SENT) {
      logger.info("Skipping duplicate Kafka notification event", {
        eventId: event.eventId,
        eventType: event.eventType,
      });
      return { processed: false, duplicate: true };
    }

    const bookingContext = await notificationsRepository.findBookingContext(
      event.data.bookingId
    );
    if (!bookingContext) {
      logger.warn("Booking not found for notification event; skipping", {
        eventId: event.eventId,
        bookingId: event.data.bookingId,
      });
      return { processed: false, duplicate: false };
    }

    const email = buildEmailContent(event, bookingContext);
    const defaultChannel = getSmtpConfig().configured
      ? NotificationChannel.EMAIL
      : NotificationChannel.DEV_LOG;

    const logRecord = await notificationsRepository.createOrGetPendingLog({
      bookingId: bookingContext.id,
      eventId: event.eventId,
      eventType: event.eventType,
      recipientEmail: event.data.guestEmail,
      channel: defaultChannel,
      subject: email.subject,
      payload: event as unknown as Prisma.InputJsonValue,
    });

    if (logRecord.status === NotificationStatus.SENT) {
      return { processed: false, duplicate: true };
    }

    try {
      const delivery = await deliverNotificationEmail({
        to: event.data.guestEmail,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });

      await notificationsRepository.markSent(logRecord.id, delivery.channel);
      logger.info("Notification processed and logged", {
        eventId: event.eventId,
        bookingId: bookingContext.id,
        channel: delivery.channel,
      });
      return { processed: true, duplicate: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await notificationsRepository.markFailed(logRecord.id, message);
      logger.error("Notification delivery failed", {
        eventId: event.eventId,
        bookingId: bookingContext.id,
        error: message,
      });
      throw err;
    }
  },
};
