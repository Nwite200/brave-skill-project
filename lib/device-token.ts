import "server-only";

import { createHash } from "node:crypto";

/** Hash a device token before it is stored or looked up. */
export const hashDeviceToken = (token: string) => createHash("sha256").update(token).digest("hex");
