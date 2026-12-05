import { defineConfig } from "vitest/config";

// Only for `pnpm character:export`: the export runs as a one-off "test" so it can import the
// TypeScript drawing directly.
export default defineConfig({ test: { include: ["scripts/export-character.test.ts"] } });
