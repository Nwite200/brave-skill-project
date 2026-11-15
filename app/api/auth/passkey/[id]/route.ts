import { NextRequest } from "next/server";

import { db } from "@/lib/db";
import { fail, json, route, type ApiContext } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";

/** Remove one of the signed-in user's passkeys. */
export const DELETE = route(async (_req: NextRequest, ctx: ApiContext) => {
  const user = await requireUser();
  const { id } = await ctx.params;

  const passkey = await db.passkey.findUnique({ where: { id }, select: { userId: true, label: true } });
  if (!passkey || passkey.userId !== user.id) {
    return fail("That fingerprint key was not found.", 404);
  }

  await db.passkey.delete({ where: { id } });
  await audit({
    actorId: user.id,
    action: "auth.passkey_removed",
    entity: "User",
    entityId: user.id,
    meta: { device: passkey.label },
  });
  return json({ ok: true });
});
