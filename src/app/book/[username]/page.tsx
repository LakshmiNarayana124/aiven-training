import { notFound } from "next/navigation";
import { usersService } from "@/modules/users";
import { appointmentsService } from "@/modules/appointments";
import { BookingPage } from "./booking-page";

export default async function PublicBookingRoute({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let host;
  let appointmentTypes;
  try {
    host = await usersService.getPublicProfileByUsername(username);
    appointmentTypes = await appointmentsService.listPublicAppointmentTypes(host.hostId);
  } catch {
    notFound();
  }

  return (
    <BookingPage
      host={host}
      appointmentTypes={appointmentTypes}
    />
  );
}
