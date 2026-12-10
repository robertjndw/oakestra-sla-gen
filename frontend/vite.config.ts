/// <reference types="vitest/config" />
import path from "node:path";
import { oakestraAddon } from "@oakestra/dashboard-sdk/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // `name` is the addon name in /ui-addons, the marketplace definition and ADDON_ID; `prefix`
    // must equal prefix(slagen) in src/addon.css. Vitest reads this file too: the plugin sets
    // jsdom and the SDK's test setup, so there is no vitest.config.ts.
    oakestraAddon({ name: "sla-generator", prefix: "slagen", port: 5180 }),
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    // The playground's tests were written against Vitest globals; the plugin's defaults keep
    // everything else (jsdom, the SDK setup).
    globals: true,
    // @oakestra/ui/flow imports React Flow's stylesheet. Left external, Node itself would load
    // that .css file and fail; inlined, Vite handles it like any other stylesheet in a test.
    server: { deps: { inline: [/@oakestra\/ui/, /@xyflow\/react/] } },
  },
  server: {
    proxy: {
      // The dev shell calls /addon-assets/sla-generator/api/..., which its own dev proxy sends
      // here with the prefix removed. This hop does what the container's nginx does in a
      // deployment: strip /api and pass the rest to the generator backend.
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ""),
      },
    },
  },
});
