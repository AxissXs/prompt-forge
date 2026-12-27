import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  // Note: no vite-plugin-singlefile — on Cloudflare Workers the build is
  // served as standard Static Assets (hashed files, long-lived cache);
  // the Worker handles /api/* on the same origin.
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Stable vendor chunk → long-lived edge cache across app deploys.
        manualChunks: {
          vendor: ["react", "react-dom", "framer-motion"],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    // Accept any Host header (dev/preview sandboxes, tunnels, LAN devices).
    allowedHosts: true,
    // Full-stack local dev: `npm run dev` + `npm run dev:worker` in two
    // terminals (or `npm run dev:full`) — Vite proxies API calls to the
    // Worker on :8787 so the browser only ever talks to one origin.
    proxy: {
      "/api": "http://localhost:8787",
    },
  },
  preview: {
    allowedHosts: true,
    proxy: {
      "/api": "http://localhost:8787",
    },
  },
});
