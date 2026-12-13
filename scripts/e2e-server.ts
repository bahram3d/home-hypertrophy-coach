import { spawn, execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Boots the app against a disposable, freshly seeded database so end-to-end
 * tests never touch the developer's real training data.
 */
const PORT = 3210;
const root = process.cwd();
const dbFile = path.join(root, "prisma", "e2e.db");
const childEnv = {
  ...process.env,
  DATABASE_URL: `file:${dbFile.replace(/\\/g, "/")}`,
  AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-8a1c",
  UPLOAD_DIR: path.join(root, "data", "e2e-uploads"),
  NEXT_TELEMETRY_DISABLED: "1",
};

for (const suffix of ["", "-journal", "-wal", "-shm"]) {
  const file = `${dbFile}${suffix}`;
  if (existsSync(file)) rmSync(file);
}

const run = (command: string) =>
  execSync(command, { cwd: root, env: childEnv, stdio: "inherit" });

console.log("[e2e] preparing database");
run("npx prisma db push --skip-generate --force-reset");
run("npx tsx prisma/seed.ts");

console.log(`[e2e] starting Next.js on port ${PORT}`);
const server = spawn("npx", ["next", "dev", "--port", String(PORT)], {
  cwd: root,
  env: childEnv,
  stdio: "inherit",
  shell: process.platform === "win32",
});

const shutdown = (code = 0) => {
  server.kill("SIGTERM");
  process.exit(code);
};

server.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGTERM", () => shutdown());
process.on("SIGINT", () => shutdown());
