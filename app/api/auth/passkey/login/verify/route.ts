import { NextRequest } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";

import { db } from "@/lib/db";
import { enforceRateLimit, fail, json, parseJson, route } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { passkeyResponseSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { clearChallengeCookie, fromBase64URL, readChallengeCookie, relyingParty } from "@/lib/webauthn";

export const runtime = "nodejs";

const safeNext = (next: string | undefined, fallback: string) => {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
};

/** Step 2: verify the signed assertion and start a normal session. */
export const POST = route(async (req: NextRequest) => {
  await enforceRateLimit(req, "passkey-login-verify", 20, 600);

  const { response, next } = await parseJson(req, passkeyResponseSchema);
  const challenge = await readChallengeCookie();
  if (!challenge || challenge.kind !== "authentication") {
    return fail("This fingerprint request expired. Please try again.", 400);
  }

  const passkey = await db.passkey.findUnique({
    where: { credentialId: String(response?.id || "") },
    include: { user: true },
  });
  if (!passkey) {
    await clearChallengeCookie();
    return fail("This fingerprint is not recognised. Sign in with your password instead.", 404);
  }
  if (passkey.user.status !== "ACTIVE") {
    await clearChallengeCookie();
    return fail("This account has been suspended. Contact support for help.", 403);
  }

  const { rpID, origin } = relyingParty(req);
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: passkey.credentialId,
        publicKey: fromBase64URL(passkey.publicKey),
        counter: passkey.counter,
        transports: passkey.transports ? passkey.transports.split(",") : undefined,
      },
      requireUserVerification: true,
    });
  } catch (error) {
    console.warn("[passkey] authentication verification failed", error instanceof Error ? error.message : error);
    await clearChallengeCookie();
    return fail("Fingerprint sign-in failed. Please try again or use your password.", 401);
  }
  await clearChallengeCookie();

  if (!verification.verified) {
    return fail("Fingerprint sign-in failed. Please try again or use your password.", 401);
  }

  await db.passkey.update({
    where: { id: passkey.id },
    data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() },
  });

  const token = await createSessionToken(passkey.user);
  await setSessionCookie(token);
  await Promise.all([
    db.user.update({ where: { id: passkey.user.id }, data: { lastLoginAt: new Date() } }),
    audit({
      actorId: passkey.user.id,
      action: "auth.login_passkey",
      entity: "User",
      entityId: passkey.user.id,
      ip: req.headers.get("cf-connecting-ip") || undefined,
      userAgent: req.headers.get("user-agent"),
    }),
  ]);

  const fallback = passkey.user.role === "STUDENT" ? "/dashboard" : "/admin";
  return json({ ok: true, redirect: safeNext(next, fallback), role: passkey.user.role });
});
