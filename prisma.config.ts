// Prisma CLI configuration (Prisma 7+: connection URLs live here, not in schema.prisma).
// Secrets come from .env.local (preferred) or .env; neither is committed.
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct (non-pooled) connection; fall back to DATABASE_URL locally.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
});
