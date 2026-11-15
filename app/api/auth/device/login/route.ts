import { NextRequest } from "next/server";

import { db } from "@/lib/db";
import { enforceRateLimit, fail, json, parseJson, route } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { deviceLoginSchema } from "@/lib/validation";
import { hashDeviceToken } from "@/lib/device-token";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * Sign in with a device token after the phone's fingerprint / face check has
 * already succeeded locally. The token is revocable, device-bound and tied to
 * the account's tokenVersion, so changing the password also ends it.
 */
export const POST = route(async (req: NextRequest) => {
  await enforceRateLimit(req, "device-login", 20, 600);
  const { token } = await parseJson(req, deviceLoginSchema);

  const device = await db.mobileDevice.findUnique({
    where: { tokenHash: hashDeviceToken(token) },
    include: { user: true },
  });

  if (!device) {
    return fail("This phone is no longer linked. Sign in with your password.", 401);
  }
  if (device.expiresAt.getTime() <= Date.now() || device.tokenVersion !== device.user.tokenVersion) {
    await db.mobileDevice.delete({ where: { id: device.id } });
    return fail("Your fingerprint sign-in has expired. Sign in with your password.", 401);
  }
  if (device.user.status !== "ACTIVE") {
    return fail("This account has been suspended. Contact support for help.", 403);
  }
  if (device.user.role !== "STUDENT") {
    return fail("This app is for students. Use the website for staff access.", 403);
  }

  const session = await createSessionToken(device.user);
  await setSessionCookie(session);
  await Promise.all([
    db.mobileDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } }),
    db.user.update({ where: { id: device.user.id }, data: { lastLoginAt: new Date() } }),
    audit({
      actorId: device.user.id,
      action: "auth.login_biometric",
      entity: "User",
      entityId: device.user.id,
      ip: req.headers.get("cf-connecting-ip") || undefined,
      userAgent: req.headers.get("user-agent"),
    }),
  ]);

  return json({ ok: true, role: device.user.role });
});
