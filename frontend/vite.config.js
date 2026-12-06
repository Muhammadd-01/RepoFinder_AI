import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// envDir points at the project root so the frontend reads the same .env.local
// as the backend. Only VITE_-prefixed variables are exposed to the browser.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: "..",
  server: {
    port: 5173,
    proxy: {
      // Local development: forward API calls to uvicorn (same-origin in production).
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
  build: { sourcemap: false, target: "es2022" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
  },
});
