import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authService } from "@/modules/auth";
import { finishPasskeyRegistration, PASSKEY_CHALLENGE_COOKIE } from "@/modules/auth/passkeys";
import { apiErrorResponse, ValidationError } from "@/shared/errors/app-error";
export async function POST(request: NextRequest) { try { const user = await authService.requireCurrentHost(); const challenge = (await cookies()).get(PASSKEY_CHALLENGE_COOKIE)?.value; if (!challenge) throw new ValidationError("Passkey challenge expired. Please try again."); const body = await request.json(); await finishPasskeyRegistration(user.id, body.response, challenge, body.name ?? "Passkey"); const result = NextResponse.json({ verified: true }); result.cookies.delete(PASSKEY_CHALLENGE_COOKIE); return result; } catch (error) { return apiErrorResponse(error); } }
