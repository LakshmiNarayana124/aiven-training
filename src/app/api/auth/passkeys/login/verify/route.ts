import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { setSessionCookie } from "@/modules/auth/session";
import { finishPasskeyAuthentication, PASSKEY_CHALLENGE_COOKIE } from "@/modules/auth/passkeys";
import { apiErrorResponse, ValidationError } from "@/shared/errors/app-error";
export async function POST(request: NextRequest) { try { const challenge = (await cookies()).get(PASSKEY_CHALLENGE_COOKIE)?.value; if (!challenge) throw new ValidationError("Passkey challenge expired. Please try again."); const user = await finishPasskeyAuthentication((await request.json()).response, challenge); await setSessionCookie({ userId: user.id, email: user.email }); const result = NextResponse.json({ verified: true }); result.cookies.delete(PASSKEY_CHALLENGE_COOKIE); return result; } catch (error) { return apiErrorResponse(error); } }
