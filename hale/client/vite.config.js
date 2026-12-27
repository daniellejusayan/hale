import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// During development the browser calls /api on the Vite server, which forwards
// to Express. Same origin = the login cookie just works, exactly like on Netlify.
const API_TARGET = process.env.DEV_API_TARGET || "http://localhost:5000";
const proxy = { "/api": { target: API_TARGET, changeOrigin: true } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  build: { chunkSizeWarningLimit: 900 },
});
