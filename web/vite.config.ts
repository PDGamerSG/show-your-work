import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

// On the live site render.yaml passes these paths on. Here the local server does the same.
const passOn = {
  "/backpack": {
    target: "https://api.backpack.exchange",
    changeOrigin: true,
    rewrite: (path: string) => path.replace("/backpack", "/api/v1"),
  },
}

export default defineConfig({
  // Relative paths, so the built page works under any folder.
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "./src") },
  },
  server: { proxy: passOn },
  preview: { proxy: passOn },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        dashboard: resolve(import.meta.dirname, "dashboard/index.html"),
        exchange: resolve(import.meta.dirname, "exchange/index.html"),
      },
    },
  },
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
})
