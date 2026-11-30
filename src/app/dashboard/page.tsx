import { redirect } from "next/navigation";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardOverview } from "./dashboard-overview";

export default async function DashboardPage() {
  const host = await authService.getCurrentHost();
  if (!host) {
    redirect("/login");
  }

  const metrics = await bookingsService.getDashboardSummary(host.id);

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <DashboardOverview host={host} metrics={metrics} />
    </DashboardShell>
  );
}
