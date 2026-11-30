import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/infrastructure/valkey/client";
import { authService } from "@/modules/auth";
import { apiErrorResponse, RateLimitError } from "@/shared/errors/app-error";
import { getClientIp } from "@/shared/utils/request";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit("auth:register", ip, 10, 60);
    if (!limit.allowed) {
      throw new RateLimitError(
        "Too many registration attempts. Please try again shortly.",
        limit.resetAfterSeconds
      );
    }

    const body = await request.json();
    const host = await authService.registerHost(body);
    return NextResponse.json({ user: host }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
