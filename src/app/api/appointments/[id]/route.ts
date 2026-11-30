import { NextRequest, NextResponse } from "next/server";
import { appointmentsService } from "@/modules/appointments";
import { authService } from "@/modules/auth";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const host = await authService.requireCurrentHost();
    const { id } = await context.params;
    const body = await request.json();
    const appointmentType = await appointmentsService.updateAppointmentType(
      host.id,
      id,
      body
    );
    return NextResponse.json({ appointmentType });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const host = await authService.requireCurrentHost();
    const { id } = await context.params;
    await appointmentsService.deleteAppointmentType(host.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
