import { NextRequest } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";

import { db } from "@/lib/db";
import { enforceRateLimit, fail, json, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { MAX_PASSKEYS_PER_USER, relyingParty, setChallengeCookie } from "@/lib/webauthn";

export const runtime = "nodejs";

/** Step 1 of adding a passkey: ask the browser for a new credential. */
export const POST = route(async (req: NextRequest) => {
  const user = await requireUser();
  await enforceRateLimit(req, "passkey-register-options", 15, 600);

  const existing = await db.passkey.findMany({
    where: { userId: user.id },
    select: { credentialId: true, transports: true },
  });
  if (existing.length >= MAX_PASSKEYS_PER_USER) {
    return fail(`You can add up to ${MAX_PASSKEYS_PER_USER} passkeys. Remove one first.`, 409);
  }

  const { rpID } = relyingParty(req);
  const options = await generateRegistrationOptions({
    rpName: env.siteName,
    rpID,
    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: user.name,
    attestationType: "none",
    excludeCredentials: existing.map((credential) => ({
      id: credential.credentialId,
      transports: credential.transports ? credential.transports.split(",") : undefined,
    })),
    authenticatorSelection: {
      // Prefer the built-in fingerprint / Face ID / Windows Hello sensor.
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required",
    },
    preferredAuthenticatorType: "localDevice",
  });

  await setChallengeCookie({ kind: "registration", challenge: options.challenge, userId: user.id });
  return json(options);
});
