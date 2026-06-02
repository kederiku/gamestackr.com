// Polices auto-hébergées (RGPD : plus aucune requête vers Google Fonts, donc
// aucune IP visiteur transmise à Google). Variable fonts → 1 woff2 par famille,
// servi en same-origin par Vite. `font-display: swap` est inclus par défaut.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/globals.css";
// Site 100% dark mode : `<html data-theme="dark">` est fixe dans
// index.html, plus de toggle ni de localStorage à initialiser.

import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: STALE_TIMES.user,
      refetchOnWindowFocus: false,
    },
  },
});

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Missing #root element");

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
