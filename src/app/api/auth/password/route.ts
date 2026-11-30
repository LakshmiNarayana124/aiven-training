import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function PATCH(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const body = await request.json();
    await authService.changePassword(host.id, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
