/**
 * Local PostgreSQL without Docker: `npm run db:local` (leave it running in its own terminal).
 *
 * Downloads nothing at runtime: the Postgres binaries come from the `embedded-postgres` npm package.
 * Data is kept in ./.postgres-data (git-ignored). Stop with Ctrl+C.
 *
 * It listens on the same host/port/credentials as docker-compose.yml, so .env.example works for both.
 */
import { existsSync } from "node:fs";
import path from "node:path";

import EmbeddedPostgres from "embedded-postgres";

const DATA_DIR = path.join(process.cwd(), ".postgres-data");
const PORT = Number(process.env.LOCAL_DB_PORT ?? 5432);
const DB_NAME = "wedding";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: "wedding",
  password: "wedding",
  port: PORT,
  persistent: true,
  // Force UTF-8: on Windows initdb otherwise picks the system code page (WIN1252),
  // which cannot store Sinhala or Tamil text.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  // Sessions run in UTC like hosted Postgres, whatever the computer's time zone; columns are
  // "timestamp without time zone" and hold UTC.
  postgresFlags: ["-c", "timezone=UTC"],
  onLog: () => {}, // keep the console quiet; errors are still thrown
});

async function main(): Promise<void> {
  const firstRun = !existsSync(path.join(DATA_DIR, "PG_VERSION"));
  if (firstRun) {
    console.log("Initialising a new local Postgres cluster in .postgres-data …");
    await pg.initialise();
  }
  await pg.start();

  if (firstRun) {
    await pg.createDatabase(DB_NAME);
  }

  console.log(`Postgres is running: postgresql://wedding:wedding@localhost:${PORT}/${DB_NAME}`);
  console.log("Press Ctrl+C to stop.");

  const shutdown = async (): Promise<void> => {
    console.log("\nStopping Postgres …");
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  // Keep the process alive.
  setInterval(() => {}, 1 << 30);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
