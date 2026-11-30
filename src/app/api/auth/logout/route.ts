import { NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function POST() {
  try {
    await authService.logoutHost();
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
