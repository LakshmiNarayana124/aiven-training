import { NextResponse } from "next/server";
import { beginPasskeyAuthentication, PASSKEY_CHALLENGE_COOKIE } from "@/modules/auth/passkeys";
import { apiErrorResponse } from "@/shared/errors/app-error";
export async function POST() { try { const options = await beginPasskeyAuthentication(); const response = NextResponse.json(options); response.cookies.set(PASSKEY_CHALLENGE_COOKIE, options.challenge, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 300, path: "/" }); return response; } catch (error) { return apiErrorResponse(error); } }
