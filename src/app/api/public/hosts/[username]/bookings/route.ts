import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/infrastructure/valkey/client";
import { bookingsService } from "@/modules/bookings";
import { apiErrorResponse, RateLimitError } from "@/shared/errors/app-error";
import { getClientIp } from "@/shared/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit("public:booking", ip, 15, 60);
    if (!limit.allowed) {
      throw new RateLimitError(
        "Too many booking requests from your network. Please wait a minute and retry.",
        limit.resetAfterSeconds
      );
    }

    const { username } = await context.params;
    const idempotencyKey = request.headers.get("idempotency-key");
    const body = await request.json();

    const result = await bookingsService.createPublicBooking(
      username,
      body,
      idempotencyKey
    );

    return NextResponse.json(
      {
        booking: result.booking,
        idempotentReplay: result.idempotentReplay,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
