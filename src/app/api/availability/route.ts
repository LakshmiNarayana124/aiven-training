import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { availabilityService } from "@/modules/availability";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET() {
  try {
    const host = await authService.requireCurrentHost();
    const availability = await availabilityService.getHostConfiguration(host.id);
    return NextResponse.json({ availability });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const body = await request.json();
    const availability =
      await availabilityService.updateAvailabilityConfiguration(host.id, body);
    return NextResponse.json({ availability });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
