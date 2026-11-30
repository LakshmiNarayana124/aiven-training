import { redirect } from "next/navigation";
import { authService } from "@/modules/auth";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const host = await authService.getCurrentHost();
  if (!host) redirect("/login");

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <ProfileForm host={host} />
    </DashboardShell>
  );
}
