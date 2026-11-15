import { NextRequest } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";

import { db } from "@/lib/db";
import { enforceRateLimit, fail, json, parseJson, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { passkeyResponseSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import {
  clearChallengeCookie,
  describeDevice,
  readChallengeCookie,
  relyingParty,
  toBase64URL,
} from "@/lib/webauthn";

export const runtime = "nodejs";

/** Step 2: verify the new credential and store its public key. */
export const POST = route(async (req: NextRequest) => {
  const user = await requireUser();
  await enforceRateLimit(req, "passkey-register-verify", 20, 600);

  const { response } = await parseJson(req, passkeyResponseSchema);
  const challenge = await readChallengeCookie();
  if (!challenge || challenge.kind !== "registration" || challenge.userId !== user.id) {
    return fail("This fingerprint setup expired. Please start again.", 400);
  }

  const { rpID, origin } = relyingParty(req);
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch (error) {
    console.warn("[passkey] registration verification failed", error instanceof Error ? error.message : error);
    await clearChallengeCookie();
    return fail("This device could not be verified. Please try again.", 400);
  }
  await clearChallengeCookie();

  if (!verification.verified) {
    return fail("This device could not be verified. Please try again.", 400);
  }

  const credential = verification.registrationInfo.credential;
  const alreadyUsed = await db.passkey.findUnique({ where: { credentialId: credential.id } });
  if (alreadyUsed) {
    return fail("This device already has a fingerprint key for an account.", 409);
  }

  await db.passkey.create({
    data: {
      userId: user.id,
      credentialId: credential.id,
      publicKey: toBase64URL(credential.publicKey),
      counter: credential.counter ?? 0,
      transports: credential.transports?.join(",") || null,
      deviceType: verification.registrationInfo.credentialDeviceType,
      backedUp: verification.registrationInfo.credentialBackedUp,
      label: describeDevice(req.headers.get("user-agent")),
    },
  });

  await audit({
    actorId: user.id,
    action: "auth.passkey_added",
    entity: "User",
    entityId: user.id,
    meta: { device: describeDevice(req.headers.get("user-agent")) },
  });

  return json({ ok: true });
});
