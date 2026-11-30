import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const host = await authService.requireCurrentHost();
    const { id } = await context.params;
    const booking = await bookingsService.getHostBookingDetails(host.id, id);
    return NextResponse.json({ booking });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
