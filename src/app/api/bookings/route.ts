import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { bookingsService } from "@/modules/bookings";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") ?? "ALL";
    const search = searchParams.get("search") ?? undefined;

    const [bookings, metrics] = await Promise.all([
      bookingsService.listHostBookings(host.id, { status, search }),
      bookingsService.getDashboardSummary(host.id),
    ]);

    return NextResponse.json({ bookings, metrics });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
