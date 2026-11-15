import "server-only";

import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

/**
 * WebAuthn (passkey) plumbing.
 *
 * Passkeys are the free, browser-native way to sign in with the fingerprint,
 * Face ID, Windows Hello or screen lock a device already has. There is no paid
 * provider involved: the browser talks to the operating system authenticator
 * and we only store the public key it returns.
 */

export const WEBAUTHN_COOKIE = "bs_webauthn";
const CHALLENGE_TTL_SECONDS = 5 * 60;
const CHALLENGE_AUDIENCE = "brave-skill-webauthn";

export const MAX_PASSKEYS_PER_USER = 10;

export type ChallengeKind = "registration" | "authentication";

export type ChallengePayload = {
  kind: ChallengeKind;
  challenge: string;
  userId?: string;
};

const secretKey = () => new TextEncoder().encode(env.authSecret);

export function toBase64URL(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export function fromBase64URL(value: string): Uint8Array<ArrayBuffer> {
  const decoded = Buffer.from(value, "base64url");
  // Copy into a fresh ArrayBuffer so the type is compatible with Web Crypto
  // and SimpleWebAuthn's BufferSource arguments.
  const bytes = new Uint8Array(decoded.byteLength);
  bytes.set(decoded);
  return bytes;
}

/**
 * The RP ID and origin must match the host the browser is on. Deriving them
 * from the request keeps passkeys working on localhost, the workers.dev
 * preview host and the custom domain without extra configuration.
 */
export function relyingParty(req: NextRequest) {
  const host = req.headers.get("host") || new URL(env.siteUrl).host;
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwardedProto || (env.isProduction ? "https" : "http");
  return { rpID: host.split(":")[0], origin: `${proto}://${host}` };
}

export async function setChallengeCookie(payload: ChallengePayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("brave-skill")
    .setAudience(CHALLENGE_AUDIENCE)
    .setExpirationTime(`${CHALLENGE_TTL_SECONDS}s`)
    .sign(secretKey());

  const jar = await cookies();
  jar.set(WEBAUTHN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: CHALLENGE_TTL_SECONDS,
  });
}

export async function readChallengeCookie(): Promise<ChallengePayload | null> {
  const jar = await cookies();
  const token = jar.get(WEBAUTHN_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: "brave-skill",
      audience: CHALLENGE_AUDIENCE,
    });
    if (typeof payload.challenge !== "string") return null;
    if (payload.kind !== "registration" && payload.kind !== "authentication") return null;
    return {
      kind: payload.kind,
      challenge: payload.challenge,
      userId: typeof payload.userId === "string" ? payload.userId : undefined,
    };
  } catch {
    return null;
  }
}

export async function clearChallengeCookie() {
  const jar = await cookies();
  jar.set(WEBAUTHN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: 0,
  });
}

/** A short, human label for the passkey list, e.g. "iPhone · Safari". */
export function describeDevice(userAgent: string | null): string {
  const ua = userAgent || "";
  const device = /iPhone/i.test(ua)
    ? "iPhone"
    : /iPad/i.test(ua)
      ? "iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Macintosh|Mac OS X/i.test(ua)
          ? "Mac"
          : /Windows/i.test(ua)
            ? "Windows"
            : /Linux/i.test(ua)
              ? "Linux"
              : "This device";

  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /OPR\//i.test(ua)
      ? "Opera"
      : /Chrome\//i.test(ua)
        ? "Chrome"
        : /Firefox\//i.test(ua)
          ? "Firefox"
          : /Safari\//i.test(ua)
            ? "Safari"
            : null;

  return browser ? `${device} · ${browser}` : device;
}
