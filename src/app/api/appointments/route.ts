import { NextRequest, NextResponse } from "next/server";
import { appointmentsService } from "@/modules/appointments";
import { authService } from "@/modules/auth";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET() {
  try {
    const host = await authService.requireCurrentHost();
    const appointmentTypes = await appointmentsService.listHostAppointmentTypes(
      host.id
    );
    return NextResponse.json({ appointmentTypes });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const body = await request.json();
    const appointmentType = await appointmentsService.createAppointmentType(
      host.id,
      body
    );
    return NextResponse.json({ appointmentType }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
