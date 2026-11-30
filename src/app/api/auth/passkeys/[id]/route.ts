import { NextRequest, NextResponse } from "next/server";
import { authService } from "@/modules/auth";
import { authRepository } from "@/modules/auth/repository";
import { apiErrorResponse } from "@/shared/errors/app-error";
export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) { try { const user = await authService.requireCurrentHost(); await authRepository.deletePasskey(user.id, (await context.params).id); return new NextResponse(null, { status: 204 }); } catch (error) { return apiErrorResponse(error); } }
