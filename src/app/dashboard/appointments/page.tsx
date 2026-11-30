import { redirect } from "next/navigation";
import { authService } from "@/modules/auth";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AppointmentsManager } from "./appointments-manager";
import { appointmentsService } from "@/modules/appointments";

export default async function AppointmentsPage() {
  const host = await authService.getCurrentHost();
  if (!host) redirect("/login");

  const appointmentTypes = await appointmentsService.listHostAppointmentTypes(host.id);

  return (
    <DashboardShell
      host={{
        fullName: host.profile.fullName,
        email: host.email,
        username: host.profile.username,
        timezone: host.profile.timezone,
      }}
    >
      <AppointmentsManager
        initialTypes={appointmentTypes}
        username={host.profile.username}
      />
    </DashboardShell>
  );
}
