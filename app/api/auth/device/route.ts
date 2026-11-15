import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";

import { db } from "@/lib/db";
import { enforceRateLimit, json, parseJson, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { deviceLoginSchema, deviceTokenSchema } from "@/lib/validation";
import { hashDeviceToken } from "@/lib/device-token";
import { describeDevice } from "@/lib/webauthn";

export const runtime = "nodejs";

const DEVICE_DAYS = 180;
const MAX_DEVICES = 5;

/**
 * Enrol this Android device for fingerprint sign-in. The raw token is returned
 * exactly once and kept by the app in Android Keystore-backed secure storage;
 * only its hash lives in the database.
 */
export const POST = route(async (req: NextRequest) => {
  const user = await requireUser();
  await enforceRateLimit(req, "device-enrol", 10, 600);

  const data = await parseJson(req, deviceTokenSchema);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashDeviceToken(token);

  const devices = await db.mobileDevice.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (devices.length >= MAX_DEVICES) {
    await db.mobileDevice.deleteMany({
      where: { id: { in: devices.slice(0, devices.length - MAX_DEVICES + 1).map((device) => device.id) } },
    });
  }

  const expiresAt = new Date(Date.now() + DEVICE_DAYS * 86_400_000);
  await db.mobileDevice.create({
    data: {
      userId: user.id,
      tokenHash,
      tokenVersion: user.tokenVersion,
      label: data.label || describeDevice(req.headers.get("user-agent")),
      platform: data.platform || null,
      expiresAt,
    },
  });

  return json({ ok: true, token, expiresAt });
});

/** Revoke the device token on sign-out. */
export const DELETE = route(async (req: NextRequest) => {
  await enforceRateLimit(req, "device-revoke", 20, 600);
  const { token } = await parseJson(req, deviceLoginSchema);
  await db.mobileDevice.deleteMany({ where: { tokenHash: hashDeviceToken(token) } });
  return json({ ok: true });
});
