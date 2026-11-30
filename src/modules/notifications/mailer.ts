import nodemailer from "nodemailer";
import { NotificationChannel } from "@prisma/client";
import { getSmtpConfig } from "@/config/env";
import { logger } from "@/shared/utils/logger";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface DeliveryResult {
  channel: NotificationChannel;
  messageId: string;
}

export async function deliverNotificationEmail(
  message: EmailMessage
): Promise<DeliveryResult> {
  const smtp = getSmtpConfig();

  if (!smtp.configured || !smtp.host || !smtp.user || !smtp.pass) {
    // Development Notification Logger fallback when SMTP credentials are not configured
    logger.info("DEV_NOTIFICATION_LOGGER email dispatched", {
      to: message.to,
      subject: message.subject,
      preview: message.text,
    });
    return {
      channel: NotificationChannel.DEV_LOG,
      messageId: `devlog-${Date.now()}`,
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const info = await transporter.sendMail({
    from: smtp.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  return {
    channel: NotificationChannel.EMAIL,
    messageId: info.messageId,
  };
}
