import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { usersService } from "@/modules/users";
import { apiErrorResponse } from "@/shared/errors/app-error";

export async function GET() {
  try {
    const host = await authService.requireCurrentHost();
    const profile = await usersService.getHostProfile(host.id);
    return NextResponse.json({ profile });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const host = await authService.requireCurrentHost();
    const body = await request.json();
    const profile = await usersService.updateProfile(host.id, body);
    return NextResponse.json({ profile });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
