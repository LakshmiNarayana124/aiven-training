import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { getEnv } from "@/config/env";
import { UnauthorizedError } from "@/shared/errors/app-error";
import { authRepository } from "./repository";

export const PASSKEY_CHALLENGE_COOKIE = "schedula_passkey_challenge";

function rpConfig() {
  const origin = getEnv().APP_URL;
  return { origin, rpID: new URL(origin).hostname };
}

export async function beginPasskeyRegistration(user: { id: string; email: string; profile: { fullName: string } }) {
  const { rpID } = rpConfig();
  const passkeys = await authRepository.listPasskeys(user.id);
  return generateRegistrationOptions({
    rpName: "Schedula",
    rpID,
    userName: user.email,
    userDisplayName: user.profile.fullName,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: passkeys.map((passkey) => ({ id: passkey.credentialID, transports: passkey.transports })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
  });
}

export async function finishPasskeyRegistration(userId: string, response: RegistrationResponseJSON, expectedChallenge: string, name: string) {
  const { origin, rpID } = rpConfig();
  const verification = await verifyRegistrationResponse({ response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
  if (!verification.verified || !verification.registrationInfo) throw new UnauthorizedError("Passkey registration could not be verified.");
  const info = verification.registrationInfo;
  await authRepository.createPasskey({
    userId, credentialID: info.credential.id, publicKey: Buffer.from(info.credential.publicKey), counter: info.credential.counter,
    transports: response.response.transports ?? [], deviceType: info.credentialDeviceType, backedUp: info.credentialBackedUp,
    name: name.trim().slice(0, 60) || "Passkey",
  });
}

export async function beginPasskeyAuthentication() {
  const { rpID } = rpConfig();
  return generateAuthenticationOptions({ rpID, userVerification: "required" });
}

export async function finishPasskeyAuthentication(response: AuthenticationResponseJSON, expectedChallenge: string) {
  const passkey = await authRepository.findPasskey(response.id);
  if (!passkey || !passkey.user.isActive || !passkey.user.profile) throw new UnauthorizedError("This passkey is not recognized.");
  const { origin, rpID } = rpConfig();
  const verification = await verifyAuthenticationResponse({
    response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: passkey.credentialID, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter, transports: passkey.transports },
  });
  if (!verification.verified) throw new UnauthorizedError("Passkey verification failed.");
  await authRepository.updatePasskeyCounter(passkey.credentialID, verification.authenticationInfo.newCounter);
  return passkey.user;
}
