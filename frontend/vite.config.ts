import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// /api e os arquivos do Django (/static do Swagger, /admin) vão para o backend. No
// Docker, API_ALVO aponta para o serviço backend (docker-compose.yml); fora dele, localhost.
const alvo = process.env.API_ALVO ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // O Host original (localhost) é mantido, então o ALLOWED_HOSTS do Django não muda.
    proxy: Object.fromEntries(["/api", "/static", "/admin"].map((p) => [p, { target: alvo, changeOrigin: false }])),
    watch: process.env.VITE_VARREDURA ? { usePolling: true, interval: 300 } : undefined,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testes/configuracao.ts"],
    css: false,
  },
});
