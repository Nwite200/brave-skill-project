import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { join } from "node:path";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Cloudflare Workers: Prisma talks to D1 through the official driver adapter.
  // D1 is SQLite, so the schema stores roles and statuses as plain strings.
  if (process.env.CF_WORKER === "1") {
    const { env } = getCloudflareContext();
    return new PrismaClient({
      adapter: new PrismaD1(env.DB),
      log: ["error"],
    });
  }

  // Node (local development, seeding, scripts): a plain SQLite file.
  // Prisma resolves `file:` URLs relative to the schema directory when the CLI
  // runs, but relative to the process CWD at runtime. Normalise so both point
  // at the same file (prisma/dev.db).
  const raw = process.env.DATABASE_URL ?? "file:./dev.db";
  const url = raw.startsWith("file:./")
    ? `file:${join(process.cwd(), "prisma", raw.slice("file:./".length))}`
    : raw;
  return new PrismaClient({
    datasourceUrl: url,
    log: process.env.NODE_ENV === "production" ? ["error"] : ["error", "warn"],
  });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient();
  return globalForPrisma.prisma;
}

// Create the client lazily, on first use, so importing this module never
// throws. Next.js imports route modules while collecting page data at build
// time, when the database is not reachable.
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
