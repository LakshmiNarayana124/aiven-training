"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  UserCircle,
  XCircle,
} from "lucide-react";
import { BookingStatus } from "@prisma/client";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { formatDateTimeInZone } from "@/shared/utils/time";
import type { AuthenticatedHost } from "@/modules/auth";

interface Metrics {
  totalCount: number;
  upcomingCount: number;
  completedCount: number;
  cancelledCount: number;
  pendingCount: number;
  recentBookings: Array<{
    id: string;
    bookingReference: string;
    guestName: string;
    guestEmail: string;
    startTime: Date;
    status: BookingStatus;
    appointmentType: { title: string; color: string; durationMinutes: number };
  }>;
}

export function DashboardOverview({
  host,
  metrics,
}: {
  host: AuthenticatedHost;
  metrics: Metrics;
}) {
  const tz = host.profile.timezone;

  const stats = [
    {
      label: "Total bookings",
      value: metrics.totalCount,
      icon: CalendarClock,
      iconBg: "bg-zinc-100 text-zinc-600",
    },
    {
      label: "Upcoming",
      value: metrics.upcomingCount,
      icon: Calendar,
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      label: "Completed",
      value: metrics.completedCount,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Cancelled",
      value: metrics.cancelledCount,
      icon: XCircle,
      iconBg: "bg-zinc-100 text-zinc-500",
    },
  ];

  const quickActions = [
    { href: "/dashboard/appointments", label: "Manage appointment types", icon: Calendar },
    { href: "/dashboard/availability", label: "Edit availability", icon: Clock },
    { href: "/dashboard/bookings", label: "View all bookings", icon: CalendarCheck },
    { href: "/dashboard/profile", label: "Update profile", icon: UserCircle },
  ];

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-zinc-950">
          Good{getDayPart()}, {host.profile.fullName.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Here&apos;s a summary of your Schedula activity.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-zinc-200 bg-white p-5 flex items-start gap-3"
            >
              <div className={`shrink-0 rounded-lg p-2 ${stat.iconBg}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-2xl font-bold text-zinc-950 tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">{stat.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent activity */}
        <div className="lg:col-span-2 rounded-xl border border-zinc-200 bg-white">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-zinc-950">
              Recent bookings
            </h2>
            <Link
              href="/dashboard/bookings"
              className="text-xs text-zinc-500 hover:text-zinc-950 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {metrics.recentBookings.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <CalendarClock className="h-8 w-8 text-zinc-300 mx-auto mb-3" />
              <p className="text-sm text-zinc-500">No bookings yet.</p>
              <p className="text-xs text-zinc-400 mt-1">
                Share your booking link to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {metrics.recentBookings.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/dashboard/bookings/${booking.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 hover:bg-zinc-50 transition-colors"
                  >
                    <div
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: booking.appointmentType.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-950 truncate">
                        {booking.guestName}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {booking.appointmentType.title} ·{" "}
                        {formatDateTimeInZone(booking.startTime, tz, "MMM d, h:mm a")}
                      </p>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Quick actions */}
        <div className="rounded-xl border border-zinc-200 bg-white">
          <div className="border-b border-zinc-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-zinc-950">Quick actions</h2>
          </div>
          <div className="p-3 space-y-1">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition-colors"
                >
                  <Icon className="h-4 w-4 text-zinc-400 shrink-0" />
                  {action.label}
                </Link>
              );
            })}
          </div>

          <div className="border-t border-zinc-100 p-4 mx-2 mb-2">
            <p className="text-xs text-zinc-500 mb-2">Your booking page</p>
            <Link
              href={`/book/${host.profile.username}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              /book/{host.profile.username}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Pending notice */}
      {metrics.pendingCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-amber-800">
              {metrics.pendingCount} pending{" "}
              {metrics.pendingCount === 1 ? "booking" : "bookings"} awaiting your review
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Confirm or cancel these requests from the Bookings page.
            </p>
          </div>
          <Link
            href="/dashboard/bookings?status=PENDING"
            className="shrink-0 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 transition-colors"
          >
            Review
          </Link>
        </div>
      )}
    </div>
  );
}

function getDayPart() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
