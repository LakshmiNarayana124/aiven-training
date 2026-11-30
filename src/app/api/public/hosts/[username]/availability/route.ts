import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/infrastructure/valkey/client";
import { availabilityService } from "@/modules/availability";
import { apiErrorResponse, RateLimitError } from "@/shared/errors/app-error";
import { getClientIp } from "@/shared/utils/request";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit("public:availability", ip, 120, 60);
    if (!limit.allowed) {
      throw new RateLimitError(
        "Rate limit exceeded while fetching availability slots.",
        limit.resetAfterSeconds
      );
    }

    const { username } = await context.params;
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const appointmentTypeId = searchParams.get("appointmentTypeId");

    const availability = await availabilityService.getPublicAvailabilityForDate(
      username,
      { date, appointmentTypeId }
    );

    return NextResponse.json({ availability });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
