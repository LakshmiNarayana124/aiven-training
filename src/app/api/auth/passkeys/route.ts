import { NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { authRepository } from "@/modules/auth/repository";
import { apiErrorResponse } from "@/shared/errors/app-error";
export async function GET() { try { const user = await authService.requireCurrentHost(); const passkeys = await authRepository.listPasskeys(user.id); return NextResponse.json({ passkeys: passkeys.map((passkey) => ({ id: passkey.id, name: passkey.name, deviceType: passkey.deviceType, backedUp: passkey.backedUp, createdAt: passkey.createdAt, lastUsedAt: passkey.lastUsedAt })) }); } catch (error) { return apiErrorResponse(error); } }
