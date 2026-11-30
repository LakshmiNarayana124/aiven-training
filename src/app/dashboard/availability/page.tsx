import { redirect } from "next/navigation";
import { authService } from "@/modules/auth";
import { availabilityService } from "@/modules/availability";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AvailabilityManager } from "./availability-manager";

export default async function AvailabilityPage() {
  const host = await authService.getCurrentHost();
  if (!host) redirect("/login");

  const config = await availabilityService.getHostConfiguration(host.id);

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <AvailabilityManager
        profile={host.profile}
        config={config}
      />
    </DashboardShell>
  );
}
