import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Calendar } from "lucide-react";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import RescheduleForm from "./reschedule-form";

export default async function ReschedulePage({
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

  const shellHost = {
    fullName: host.profile.fullName,
    email: host.email,
    username: host.profile.username,
    timezone: host.profile.timezone,
  };

  if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") {
    return (
      <DashboardShell host={shellHost}>
        <div className="mx-auto max-w-2xl py-10 text-center">
          <Calendar className="mx-auto mb-4 h-10 w-10 text-zinc-400" />
          <h1 className="text-lg font-semibold text-zinc-950">Cannot reschedule this booking</h1>
          <p className="mt-2 text-sm text-zinc-500">Only pending or confirmed bookings can be rescheduled.</p>
          <Link href={`/dashboard/bookings/${id}`} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-zinc-700 hover:text-zinc-950">
            <ArrowLeft className="h-4 w-4" /> Back to booking
          </Link>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell host={shellHost}>
      <div className="mx-auto max-w-2xl py-4">
        <Link href={`/dashboard/bookings/${id}`} className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-950">
          <ArrowLeft className="h-4 w-4" /> Back to booking
        </Link>
        <h1 className="text-2xl font-bold text-zinc-950">Reschedule appointment</h1>
        <p className="mt-1 text-sm text-zinc-500">Choose a new time for {booking.guestName}&apos;s appointment.</p>
        <div className="mt-6">
          <RescheduleForm bookingId={id} />
        </div>
      </div>
    </DashboardShell>
  );
}
