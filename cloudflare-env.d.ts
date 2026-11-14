// Cloudflare bindings available to this Worker. Augments the global
// `CloudflareEnv` interface that @opennextjs/cloudflare declares, so
// `getCloudflareContext().env.DB` is typed without pulling Cloudflare's
// ambient types into the whole project.
import type { D1Database } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB: D1Database;
  }
}

export {};
