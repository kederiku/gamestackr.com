import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";

interface RenderRouteOptions {
  initialEntries?: string[];
}

/**
 * Render un Router en mémoire avec un QueryClient frais. Utilisé par les tests
 * d'intégration : on peut naviguer entre routes et observer les requêtes via MSW.
 */
export function renderRoute(
  routes: Parameters<typeof createMemoryRouter>[0],
  { initialEntries = ["/"] }: RenderRouteOptions = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries });
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
    router,
    queryClient,
  };
}

/** Wrap un composant isolé dans un QueryClientProvider sans router. */
export function withQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>;
}

/** Idem que withQueryClient + un MemoryRouter — pour les composants qui rendent
 * des `<Link>` mais qu'on veut tester en isolation (pas besoin de définir
 * des routes). */
export function withQueryClientAndRouter(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}
