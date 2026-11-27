import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./estilos/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { App } from "./App";

// Os dados só mudam quando o ETL roda: sem recarregar ao voltar para a aba.
const cliente = new QueryClient({
  defaultOptions: { queries: { staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false, retry: 1 } },
});

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
