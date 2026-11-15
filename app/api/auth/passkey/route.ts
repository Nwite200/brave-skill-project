import { db } from "@/lib/db";
import { json, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

/** Passkeys belonging to the signed-in user, for Account settings. */
export const GET = route(async () => {
  const user = await requireUser();
  const passkeys = await db.passkey.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true, deviceType: true, createdAt: true, lastUsedAt: true },
  });
  return json({ ok: true, passkeys });
});
