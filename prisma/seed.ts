import "dotenv/config";
import bcrypt from "bcryptjs";
import { DateTime } from "luxon";
import {
  ActorType,
  BookingAction,
  BookingStatus,
  NotificationChannel,
  NotificationStatus,
  OutboxStatus,
  PrismaClient,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Schedula PostgreSQL database...");

  const passwordHash = await bcrypt.hash("Password123!", 12);

  const host = await prisma.user.upsert({
    where: { email: "charan@schedula.edu" },
    update: {},
    create: {
      email: "charan@schedula.edu",
      passwordHash,
      isActive: true,
      profile: {
        create: {
          fullName: "Dr. Charan Kumar",
          username: "charan",
          profileImage:
            "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=256&q=80",
          bio: "Professor of Distributed Systems & Cloud Architecture. Schedule office hours for student mentoring, technical consultations, or project reviews.",
          timezone: "Asia/Kolkata",
          defaultDurationMinutes: 30,
          bufferMinutes: 10,
          minNoticeMinutes: 60,
          maxAdvanceDays: 45,
        },
      },
    },
    include: { profile: true },
  });

  const appointmentSpecs = [
    {
      title: "Student Mentoring",
      slug: "student-mentoring",
      description:
        "1-on-1 academic advising, coursework guidance, and research career mentoring.",
      durationMinutes: 30,
      meetingLocation: "https://meet.google.com/schedula-mentoring",
      color: "#2563EB",
      isActive: true,
    },
    {
      title: "Technical Consultation",
      slug: "technical-consultation",
      description:
        "Deep-dive architecture review covering PostgreSQL, Valkey caching, and Kafka event pipelines.",
      durationMinutes: 45,
      meetingLocation: "https://zoom.us/j/schedula-tech-consult",
      color: "#0F766E",
      isActive: true,
    },
    {
      title: "Project Discussion",
      slug: "project-discussion",
      description:
        "Capstone milestone review, team sprint planning, and technical demo feedback.",
      durationMinutes: 60,
      meetingLocation: "Engineering Block B · Room 304",
      color: "#7C3AED",
      isActive: true,
    },
  ];

  const appointmentTypes = [];
  for (const spec of appointmentSpecs) {
    const appt = await prisma.appointmentType.upsert({
      where: {
        hostId_slug: {
          hostId: host.id,
          slug: spec.slug,
        },
      },
      update: {
        title: spec.title,
        description: spec.description,
        durationMinutes: spec.durationMinutes,
        meetingLocation: spec.meetingLocation,
        color: spec.color,
        isActive: spec.isActive,
      },
      create: {
        hostId: host.id,
        ...spec,
      },
    });
    appointmentTypes.push(appt);
  }

  for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    await prisma.availabilityRule.upsert({
      where: {
        hostId_dayOfWeek: {
          hostId: host.id,
          dayOfWeek,
        },
      },
      update: {},
      create: {
        hostId: host.id,
        dayOfWeek,
        isEnabled: isWeekday,
        startTime: "09:00",
        endTime: "17:00",
      },
    });
  }

  const existingBreaks = await prisma.availabilityBreak.count({
    where: { hostId: host.id },
  });
  if (existingBreaks === 0) {
    await prisma.availabilityBreak.create({
      data: {
        hostId: host.id,
        dayOfWeek: null,
        startTime: "13:00",
        endTime: "14:00",
        label: "Lunch Break",
      },
    });
  }

  const hostZone = host.profile?.timezone ?? "Asia/Kolkata";
  const conferenceDate = DateTime.now()
    .setZone(hostZone)
    .plus({ days: 7 })
    .toISODate()!;

  await prisma.unavailableDate.upsert({
    where: {
      hostId_date: {
        hostId: host.id,
        date: conferenceDate,
      },
    },
    update: {},
    create: {
      hostId: host.id,
      date: conferenceDate,
      reason: "Distributed Systems Symposium",
    },
  });

  const existingBookings = await prisma.booking.count({
    where: { hostId: host.id },
  });

  if (existingBookings === 0) {
    const tomorrow = DateTime.now().setZone(hostZone).plus({ days: 1 }).set({
      hour: 10,
      minute: 0,
      second: 0,
      millisecond: 0,
    });
    const inTwoDays = DateTime.now().setZone(hostZone).plus({ days: 2 }).set({
      hour: 15,
      minute: 0,
      second: 0,
      millisecond: 0,
    });
    const threeDaysAgo = DateTime.now()
      .setZone(hostZone)
      .minus({ days: 3 })
      .set({
        hour: 11,
        minute: 0,
        second: 0,
        millisecond: 0,
      });
    const yesterday = DateTime.now()
      .setZone(hostZone)
      .minus({ days: 1 })
      .set({
        hour: 16,
        minute: 0,
        second: 0,
        millisecond: 0,
      });

    const mentoring = appointmentTypes[0];
    const consultation = appointmentTypes[1];
    const discussion = appointmentTypes[2];

    const b1 = await prisma.booking.create({
      data: {
        bookingReference: "SCH-2410A",
        hostId: host.id,
        appointmentTypeId: mentoring.id,
        guestName: "Ananya Rao",
        guestEmail: "ananya.rao@university.edu",
        guestNotes: "Would like feedback on my distributed consensus paper outline.",
        guestTimezone: "Asia/Kolkata",
        startTime: tomorrow.toUTC().toJSDate(),
        endTime: tomorrow.plus({ minutes: 30 }).toUTC().toJSDate(),
        status: BookingStatus.CONFIRMED,
        confirmedAt: new Date(),
      },
    });

    await prisma.bookingHistory.create({
      data: {
        bookingId: b1.id,
        actorType: ActorType.GUEST,
        newStatus: BookingStatus.CONFIRMED,
        action: BookingAction.CREATED,
        note: "Guest confirmed slot via public booking page.",
      },
    });

    await prisma.outboxEvent.create({
      data: {
        aggregateType: "booking",
        aggregateId: b1.id,
        topic: "appointment-created",
        eventType: "appointment.created",
        eventVersion: 1,
        status: OutboxStatus.PUBLISHED,
        publishedAt: new Date(),
        payload: {
          eventId: "seed-evt-b1-created",
          eventType: "appointment.created",
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          data: {
            bookingId: b1.id,
            hostId: host.id,
            guestEmail: b1.guestEmail,
            appointmentTypeId: mentoring.id,
            startTime: b1.startTime.toISOString(),
            endTime: b1.endTime.toISOString(),
          },
        },
      },
    });

    await prisma.notificationLog.create({
      data: {
        bookingId: b1.id,
        eventId: "seed-evt-b1-created",
        eventType: "appointment.created",
        recipientEmail: b1.guestEmail,
        channel: NotificationChannel.DEV_LOG,
        status: NotificationStatus.SENT,
        subject: `Confirmed: ${mentoring.title} with Dr. Charan Kumar`,
        payload: { bookingReference: b1.bookingReference },
        attempts: 1,
        sentAt: new Date(),
      },
    });

    const b2 = await prisma.booking.create({
      data: {
        bookingReference: "SCH-2410B",
        hostId: host.id,
        appointmentTypeId: consultation.id,
        guestName: "Marcus Chen",
        guestEmail: "marcus.chen@devstudio.io",
        guestNotes: "Reviewing Aiven Kafka outbox partitioning strategy.",
        guestTimezone: "America/Los_Angeles",
        startTime: inTwoDays.toUTC().toJSDate(),
        endTime: inTwoDays.plus({ minutes: 45 }).toUTC().toJSDate(),
        status: BookingStatus.PENDING,
      },
    });

    await prisma.bookingHistory.create({
      data: {
        bookingId: b2.id,
        actorType: ActorType.GUEST,
        newStatus: BookingStatus.PENDING,
        action: BookingAction.CREATED,
        note: "Awaiting host confirmation.",
      },
    });

    const b3 = await prisma.booking.create({
      data: {
        bookingReference: "SCH-2407C",
        hostId: host.id,
        appointmentTypeId: discussion.id,
        guestName: "Priya Nair",
        guestEmail: "priya.nair@university.edu",
        guestNotes: "Capstone milestone #2 architecture walkthrough.",
        guestTimezone: "Asia/Kolkata",
        startTime: threeDaysAgo.toUTC().toJSDate(),
        endTime: threeDaysAgo.plus({ minutes: 60 }).toUTC().toJSDate(),
        status: BookingStatus.COMPLETED,
        confirmedAt: threeDaysAgo.minus({ days: 2 }).toUTC().toJSDate(),
      },
    });

    await prisma.bookingHistory.createMany({
      data: [
        {
          bookingId: b3.id,
          actorType: ActorType.GUEST,
          newStatus: BookingStatus.CONFIRMED,
          action: BookingAction.CREATED,
          note: "Booked via public page.",
        },
        {
          bookingId: b3.id,
          actorType: ActorType.HOST,
          actorId: host.id,
          previousStatus: BookingStatus.CONFIRMED,
          newStatus: BookingStatus.COMPLETED,
          action: BookingAction.COMPLETED,
          note: "Session completed.",
        },
      ],
    });

    const b4 = await prisma.booking.create({
      data: {
        bookingReference: "SCH-2409D",
        hostId: host.id,
        appointmentTypeId: mentoring.id,
        guestName: "Liam O'Connor",
        guestEmail: "liam.oconnor@university.edu",
        guestNotes: "Thesis topic brainstorming.",
        guestTimezone: "Europe/Dublin",
        startTime: yesterday.toUTC().toJSDate(),
        endTime: yesterday.plus({ minutes: 30 }).toUTC().toJSDate(),
        status: BookingStatus.CANCELLED,
        cancellationReason: "Rescheduling for next week due to lab conflict.",
        cancelledAt: yesterday.minus({ hours: 4 }).toUTC().toJSDate(),
      },
    });

    await prisma.bookingHistory.createMany({
      data: [
        {
          bookingId: b4.id,
          actorType: ActorType.GUEST,
          newStatus: BookingStatus.CONFIRMED,
          action: BookingAction.CREATED,
          note: "Initial booking.",
        },
        {
          bookingId: b4.id,
          actorType: ActorType.HOST,
          actorId: host.id,
          previousStatus: BookingStatus.CONFIRMED,
          newStatus: BookingStatus.CANCELLED,
          action: BookingAction.CANCELLED,
          note: "Rescheduling for next week due to lab conflict.",
        },
      ],
    });
  }

  console.log("Seed complete. Demo host: charan@schedula.edu / Password123! (public URL: /book/charan)");
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
