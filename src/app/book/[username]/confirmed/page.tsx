import { notFound } from "next/navigation";
import Link from "next/link";
import { Check, Calendar, Clock, MapPin } from "lucide-react";
import { bookingsService } from "@/modules/bookings";
import { formatDateTimeInZone } from "@/shared/utils/time";
import { BrandLogo } from "@/components/brand-logo";

export default async function ConfirmedPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { username } = await params;
  const { ref } = await searchParams;

  if (!ref) notFound();

  let booking;
  try {
    booking = await bookingsService.getPublicBookingConfirmation(username, ref);
  } catch {
    notFound();
  }

  const hostTz = booking.host.profile?.timezone ?? "UTC";
  const guestTz = booking.guestTimezone ?? hostTz;

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col">
      <header className="border-b border-zinc-200 bg-white px-4 py-4">
        <div className="mx-auto max-w-4xl">
          <BrandLogo />
        </div>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 py-16">
        <div className="w-full max-w-md">
          {/* Success banner */}
          <div className="text-center mb-8">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 mb-4">
              <Check className="h-7 w-7 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-zinc-950 tracking-tight">
              Booking confirmed!
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              A confirmation will be sent to <strong>{booking.guestEmail}</strong>.
            </p>
          </div>

          {/* Booking card */}
          <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
            {/* Color top bar */}
            <div
              className="h-1.5"
              style={{ backgroundColor: booking.appointmentType.color }}
            />

            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs font-mono text-zinc-400 mb-1">{booking.bookingReference}</p>
                <h2 className="text-base font-semibold text-zinc-950">
                  {booking.appointmentType.title}
                </h2>
                <p className="text-sm text-zinc-500">
                  with {booking.host.profile?.fullName ?? booking.host.profile?.username}
                </p>
              </div>

              <div className="border-t border-zinc-100 pt-4 space-y-3 text-sm">
                <div className="flex items-start gap-2.5 text-zinc-700">
                  <Calendar className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                  <div>
                    <p>{formatDateTimeInZone(booking.startTime, hostTz)}</p>
                    <p className="text-xs text-zinc-400">{hostTz}</p>
                    {guestTz !== hostTz && (
                      <>
                        <p className="mt-1">{formatDateTimeInZone(booking.startTime, guestTz)}</p>
                        <p className="text-xs text-zinc-400">{guestTz} (your time)</p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-700">
                  <Clock className="h-4 w-4 text-zinc-400 shrink-0" />
                  {booking.appointmentType.durationMinutes} minutes
                </div>
                <div className="flex items-start gap-2.5 text-zinc-700">
                  <MapPin className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                  <span className="break-all">{booking.appointmentType.meetingLocation}</span>
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4 text-sm">
                <p className="text-xs text-zinc-500 mb-1">Guest</p>
                <p className="font-medium text-zinc-900">{booking.guestName}</p>
                <p className="text-zinc-500">{booking.guestEmail}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 text-center space-y-3">
            <Link
              href={`/book/${username}`}
              className="block rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Book another appointment
            </Link>
            <p className="text-xs text-zinc-400">
              Powered by{" "}
              <Link href="/" className="underline hover:text-zinc-700">
                Schedula
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
