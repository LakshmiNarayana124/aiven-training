import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { availabilityService } from "@/modules/availability";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function POST(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const body = await request.json();
    const unavailableDate = await availabilityService.addUnavailableDate(
      host.id,
      body
    );
    return NextResponse.json({ unavailableDate }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
