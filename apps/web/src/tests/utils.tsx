import type { components } from "@gamestackr/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import type { ComponentType, ReactNode } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { server } from "./msw/server";

interface RenderRouteOptions {
  initialEntries?: string[];
}

/**
 * Forme de route permissive pour les tests. En framework mode, les composants
 * de route ont des props typées (`loaderData`/`params`) que le `Component` de
 * `RouteObject` (ComponentType<{}>) rejette. On les accepte ici et on caste
 * vers le type React Router à l'appel de `createMemoryRouter`.
 */
type TestRoute = {
  path?: string;
  index?: boolean;
  // biome-ignore lint/suspicious/noExplicitAny: composant de route framework, props typées variables
  Component?: ComponentType<any>;
  element?: ReactNode;
  errorElement?: ReactNode;
  children?: TestRoute[];
};

/**
 * Render un Router en mémoire avec un QueryClient frais. Utilisé par les tests
 * d'intégration : on peut naviguer entre routes et observer les requêtes via MSW.
 */
export function renderRoute(
  routes: TestRoute[],
  { initialEntries = ["/"] }: RenderRouteOptions = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes as Parameters<typeof createMemoryRouter>[0], {
    initialEntries,
  });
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

// ---------------------------------------------------------------------------
// Helper de saisie du formulaire de connexion
// ---------------------------------------------------------------------------

/**
 * Remplit le formulaire de connexion (username + password) en utilisant les
 * labels accessibles plutôt que les placeholders (fragiles).
 *
 * Centralisé ici car la saisie du login est dupliquée dans plusieurs fichiers
 * de tests (auth-flows, login, integration). Tout changement cosmétique sur le
 * formulaire (ex. renommage du label) se corrige à un seul endroit.
 *
 * USAGE :
 *   const user = userEvent.setup();
 *   await fillLoginForm(user, { username: "admin", password: "secret" });
 */
export async function fillLoginForm(
  user: ReturnType<typeof userEvent.setup>,
  { username, password }: { username: string; password: string },
) {
  await user.type(screen.getByLabelText(/nom d'utilisateur/i), username);
  await user.type(screen.getByLabelText(/mot de passe/i), password);
}

// ---------------------------------------------------------------------------
// Helpers MSW : scénarios d'erreur paramétrables
// ---------------------------------------------------------------------------

type HttpMethod = "get" | "post" | "put" | "delete" | "patch";

/**
 * Override temporaire d'un endpoint MSW pour simuler une erreur HTTP.
 *
 * Wrapper minimal autour de `server.use(http[method]("*pattern", () => …))`.
 * Le handler retourné s'applique au test courant uniquement (cleanup par
 * `server.resetHandlers()` dans `afterEach` — cf. setup.ts).
 *
 * USAGE :
 *   mockApiError("get", "/v1/games/:slug/", 500);
 *   mockApiError("post", "/v1/auth/web/login/", 503, { detail: "Maintenance" });
 *   // Fetch correspondant → 500/503 avec body JSON.
 */
export function mockApiError(
  method: HttpMethod,
  endpoint: string,
  status: number,
  body: Record<string, unknown> = { detail: `Error ${status}` },
) {
  server.use(http[method](`*${endpoint}`, () => HttpResponse.json(body, { status })));
}

/**
 * Override temporaire pour simuler une erreur réseau (Promise reject).
 *
 * Utile pour tester le path "isError" des hooks TanStack Query sans même
 * que le fetch renvoie une réponse HTTP. Reproduit l'expérience offline.
 */
export function mockNetworkError(method: HttpMethod, endpoint: string) {
  server.use(http[method](`*${endpoint}`, () => HttpResponse.error()));
}

// ---------------------------------------------------------------------------
// Helpers localStorage : simuler indisponibilité (Safari mode privé)
// ---------------------------------------------------------------------------

/**
 * Remplace temporairement le `localStorage` global par un objet qui throw
 * sur toute opération — simule Safari en navigation privée où le quota est
 * à 0 ou les API throw `QuotaExceededError`. Le test doit appeler la fonction
 * de cleanup retournée (typiquement dans `afterEach` ou un bloc try/finally).
 *
 * USAGE :
 *   const restore = mockLocalStorageFailure();
 *   try { …test… } finally { restore(); }
 */
export function mockLocalStorageFailure(): () => void {
  const original = globalThis.localStorage;
  const throwingStorage = {
    getItem: () => {
      throw new DOMException("QuotaExceededError");
    },
    setItem: () => {
      throw new DOMException("QuotaExceededError");
    },
    removeItem: () => {
      throw new DOMException("QuotaExceededError");
    },
    clear: () => {
      throw new DOMException("QuotaExceededError");
    },
    key: () => null,
    length: 0,
  };
  Object.defineProperty(globalThis, "localStorage", {
    writable: true,
    configurable: true,
    value: throwingStorage,
  });
  return () => {
    Object.defineProperty(globalThis, "localStorage", {
      writable: true,
      configurable: true,
      value: original,
    });
  };
}

// ---------------------------------------------------------------------------
// Builders typés pour les fixtures de tests
// ---------------------------------------------------------------------------

type Game = components["schemas"]["Game"];
type GameDetail = components["schemas"]["GameDetail"];
type CompanyDetail = components["schemas"]["CompanyDetail"];
type Creator = components["schemas"]["Creator"];

/**
 * Factory `Game` avec defaults raisonnables. Override n'importe quel champ via
 * `overrides`. `satisfies Partial<Game>` garde la safety TS sans imposer tous
 * les champs requis (qui sont nombreux et changent souvent côté backend).
 */
export function buildFakeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 1,
    name: "Test Game",
    slug: "test-game",
    description: "",
    category: "MAIN_GAME",
    first_release_year: 2024,
    genres: [],
    franchises: [],
    tags: [],
    assets: [],
    platforms: [],
    companies: [],
    releases: [],
    age_ratings: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2024-01-01T00:00:00Z",
    ...overrides,
  } as Game;
}

/**
 * Factory `GameDetail` (variante riche de `Game` utilisée par `useGame(slug)`).
 * Hérite de `buildFakeGame` puis cast — les champs détail (companies nested,
 * alternative_names, etc.) sont optionnels côté serializer.
 */
export function buildFakeGameDetail(overrides: Partial<GameDetail> = {}): GameDetail {
  return {
    ...buildFakeGame(),
    ...overrides,
  } as GameDetail;
}

/**
 * Factory studio — retourne un objet compatible Company ET CompanyDetail (la
 * variante riche). Le retour est cast en CompanyDetail (super-type de Company)
 * pour que les tests qui passent à des composants `CompanyDetail` (StudioHero,
 * StudioStatBanner, …) compilent sans `as never`. Override accepte tout champ
 * via `Record<string, unknown>` (les deux shapes coexistent dans les tests).
 */
export function buildFakeStudio(overrides: Record<string, unknown> = {}): CompanyDetail {
  return {
    id: 1,
    name: "Test Studio",
    slug: "test-studio",
    description: "",
    logo_url: null,
    country: null,
    status: "ACTIVE",
    founded_year: 2020,
    closed_year: null,
    parent: null,
    parent_relation: null,
    children: [],
    events: [],
    external_links: [],
    name_history: [],
    logo_history: [],
    games_count: 1,
    developed_count: 1,
    published_count: 0,
    ...overrides,
  } as unknown as CompanyDetail;
}

/**
 * Factory `Creator` (créateur YouTube). Defaults minimalistes avec stats à
 * zéro — override pour scénarios avec playlists / vidéos.
 */
export function buildFakeCreator(overrides: Partial<Creator> = {}): Creator {
  return {
    id: 1,
    name: "Test Creator",
    slug: "test-creator",
    avatar_url: null,
    channel_url: null,
    playlists_count: 0,
    videos_count: 0,
    total_duration_seconds: 0,
    unique_games_count: 0,
    ...overrides,
  } as Creator;
}
