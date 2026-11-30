import { NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET() {
  try {
    const host = await authService.requireCurrentHost();
    return NextResponse.json({ user: host });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
