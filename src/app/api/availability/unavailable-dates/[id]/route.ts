import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { availabilityService } from "@/modules/availability";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const host = await authService.requireCurrentHost();
    const { id } = await context.params;
    await availabilityService.removeUnavailableDate(host.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
