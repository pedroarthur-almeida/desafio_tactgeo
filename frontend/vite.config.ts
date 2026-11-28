import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// As chamadas a /api vão para o backend Django. Em Docker, API_ALVO aponta para a
// máquina (host.docker.internal); fora dele, para localhost.
const alvo = process.env.API_ALVO ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // O Host original (localhost) é mantido, então o ALLOWED_HOSTS do Django não muda.
    proxy: { "/api": { target: alvo, changeOrigin: false } },
    watch: process.env.VITE_VARREDURA ? { usePolling: true, interval: 300 } : undefined,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testes/configuracao.ts"],
    css: false,
  },
});
