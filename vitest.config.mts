import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Started from a Git Bash path (`cd /d/…`) the working directory is "d:\…" while modules resolve
// to "D:\…", so vitest loaded twice and every file failed with "reading 'config'". Normalise it.
const root = fileURLToPath(new URL(".", import.meta.url));
if (process.cwd() !== root.replace(/[\\/]$/, "")) process.chdir(root);

export default defineConfig({
  root,
  plugins: [react()],
  resolve: { tsconfigPaths: true }, // resolves the "@/…" alias from tsconfig.json
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    // `server-only` throws outside a React Server Components bundle; stub it in unit tests.
    alias: {
      "server-only": fileURLToPath(new URL("./tests/unit/stubs/server-only.ts", import.meta.url)),
    },
  },
});
