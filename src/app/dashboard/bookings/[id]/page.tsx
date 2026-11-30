import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, Mail, Clock, CalendarClock } from "lucide-react";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { formatDateTimeInZone } from "@/shared/utils/time";
import { BookingActions } from "./booking-actions";

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const host = await authService.getCurrentHost();
  if (!host) redirect("/login");

  const { id } = await params;

  let booking;
  try {
    booking = await bookingsService.getHostBookingDetails(host.id, id);
  } catch {
    notFound();
  }

  const tz = host.profile.timezone;

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/bookings"
            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-zinc-950">Booking Details</h1>
            <p className="text-xs font-mono text-zinc-400">{booking.bookingReference}</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main details */}
          <div className="lg:col-span-2 space-y-5">
            {/* Session card */}
            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: booking.appointmentType.color }}
                  />
                  <h2 className="text-base font-semibold text-zinc-950">
                    {booking.appointmentType.title}
                  </h2>
                </div>
                <BookingStatusBadge status={booking.status} />
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5 text-zinc-700">
                  <CalendarClock className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                  <div>
                    <p>{formatDateTimeInZone(booking.startTime, tz)}</p>
                    <p className="text-xs text-zinc-400">Host time zone · {tz}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-700">
                  <Clock className="h-4 w-4 text-zinc-400 shrink-0" />
                  <span>{booking.appointmentType.durationMinutes} minutes</span>
                </div>
                <div className="flex items-start gap-2.5 text-zinc-700">
                  <MapPin className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                  <span className="break-all">{booking.appointmentType.meetingLocation}</span>
                </div>
              </div>
            </div>

            {/* Guest info */}
            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-zinc-950 mb-4">Guest</h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 font-medium text-sm">
                    {booking.guestName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-zinc-950">{booking.guestName}</p>
                    <p className="text-xs text-zinc-500">{booking.guestTimezone}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-700">
                  <Mail className="h-4 w-4 text-zinc-400 shrink-0" />
                  <a
                    href={`mailto:${booking.guestEmail}`}
                    className="hover:underline text-blue-600"
                  >
                    {booking.guestEmail}
                  </a>
                </div>
                {booking.guestNotes && (
                  <div className="rounded-lg bg-zinc-50 border border-zinc-100 p-3">
                    <p className="text-xs font-medium text-zinc-500 mb-1">Notes from guest</p>
                    <p className="text-sm text-zinc-700">{booking.guestNotes}</p>
                  </div>
                )}
              </div>
            </div>

            {/* History */}
            {booking.history.length > 0 && (
              <div className="rounded-xl border border-zinc-200 bg-white p-6">
                <h2 className="text-sm font-semibold text-zinc-950 mb-4">Booking history</h2>
                <ul className="space-y-3">
                  {booking.history.map((h) => (
                    <li key={h.id} className="flex items-start gap-3 text-xs">
                      <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-zinc-300 shrink-0" />
                      <div>
                        <p className="font-medium text-zinc-800">
                          {h.action.charAt(0) + h.action.slice(1).toLowerCase()} by{" "}
                          {h.actorType.toLowerCase()}
                        </p>
                        {h.note && <p className="text-zinc-500">{h.note}</p>}
                        <p className="text-zinc-400 mt-0.5">
                          {formatDateTimeInZone(h.createdAt, tz, "MMM d, yyyy · h:mm a")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Actions */}
          <div>
            <BookingActions booking={booking} />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
