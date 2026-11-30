import { redirect } from "next/navigation";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { BookingsManager } from "./bookings-manager";

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const host = await authService.getCurrentHost();
  if (!host) redirect("/login");

  const sp = await searchParams;
  const { bookings, metrics } = await (async () => {
    const [b, m] = await Promise.all([
      bookingsService.listHostBookings(host.id, {
        status: sp.status || "ALL",
        search: sp.search,
      }),
      bookingsService.getDashboardSummary(host.id),
    ]);
    return { bookings: b, metrics: m };
  })();

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <BookingsManager
        bookings={bookings}
        metrics={metrics}
        hostTimezone={host.profile.timezone}
        initialStatus={sp.status || "ALL"}
      />
    </DashboardShell>
  );
}
