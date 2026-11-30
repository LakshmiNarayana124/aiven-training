import { NextRequest, NextResponse } from "next/server";
import { appointmentsService } from "@/modules/appointments";
import { usersService } from "@/modules/users";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const host = await usersService.getPublicProfileByUsername(username);
    const appointmentTypes =
      await appointmentsService.listPublicAppointmentTypes(host.hostId);

    return NextResponse.json({
      host: {
        fullName: host.fullName,
        username: host.username,
        profileImage: host.profileImage,
        bio: host.bio,
        timezone: host.timezone,
        maxAdvanceDays: host.maxAdvanceDays,
      },
      appointmentTypes,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
