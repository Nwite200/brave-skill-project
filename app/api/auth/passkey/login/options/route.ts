import { NextRequest } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";

import { db } from "@/lib/db";
import { enforceRateLimit, fail, json, parseJson, route } from "@/lib/api";
import { passkeyLoginOptionsSchema } from "@/lib/validation";
import { relyingParty, setChallengeCookie } from "@/lib/webauthn";

export const runtime = "nodejs";

/**
 * Step 1 of fingerprint sign-in. When an email is supplied we can narrow the
 * prompt to that account's passkeys; without one the browser offers any
 * discoverable passkey for this site.
 */
export const POST = route(async (req: NextRequest) => {
  await enforceRateLimit(req, "passkey-login-options", 20, 600);
  const data = await parseJson(req, passkeyLoginOptionsSchema);

  let allowCredentials: { id: string; transports?: string[] }[] | undefined;
  if (data.email) {
    const user = await db.user.findUnique({
      where: { email: data.email },
      select: {
        status: true,
        passkeys: { select: { credentialId: true, transports: true } },
      },
    });
    if (!user || user.status !== "ACTIVE" || user.passkeys.length === 0) {
      return fail(
        "No fingerprint sign-in is set up for that email. Sign in with your password, then add it in Account settings.",
        404,
      );
    }
    allowCredentials = user.passkeys.map((passkey) => ({
      id: passkey.credentialId,
      transports: passkey.transports ? passkey.transports.split(",") : undefined,
    }));
  }

  const { rpID } = relyingParty(req);
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials,
    // requireUserVerification makes the OS ask for the fingerprint / Face ID
    // rather than merely confirming the user is present.
    userVerification: "required",
  });

  await setChallengeCookie({ kind: "authentication", challenge: options.challenge });
  return json(options);
});
