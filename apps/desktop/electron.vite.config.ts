import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

// Workspace packages are used from source and bundled, so no build step is
// needed for them and the packaged app doesn't depend on workspace links.
const root = fileURLToPath(new URL(".", import.meta.url));
const alias = {
  "@shooty/core": resolve(root, "../../packages/core/src/index.ts"),
  "@shooty/design-tokens": resolve(root, "../../packages/design-tokens/src/index.ts"),
};

export default defineConfig({
  main: {
    resolve: { alias },
    build: { externalizeDeps: { exclude: ["@shooty/core", "@shooty/design-tokens"] } },
  },
  preload: {
    resolve: { alias },
    build: {
      externalizeDeps: false,
      rollupOptions: { output: { format: "cjs", entryFileNames: "[name].cjs" } },
    },
  },
  renderer: {
    resolve: { alias },
    plugins: [react()],
  },
});
