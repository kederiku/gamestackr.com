import {
  ApiError,
  fetchAllPages,
  type Game,
  type LegalDoc,
  type LegalDocKey,
  queryKeys,
} from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";
import { dehydrate, QueryClient } from "@tanstack/react-query";
import { data as routeData } from "react-router";
import { privateNoCacheHeaders } from "@/lib/routeHeaders";
import { ssrFetch } from "@/ssr/publicFetch";

export { ssrFetch };

/** Un client par chargement. Seul l'état déshydraté traverse la requête.
 * Une erreur de la ressource principale est traitée par fetchCatalogDetail. */
export function makeLoaderClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: STALE_TIMES.catalog } },
  });
}

export function catalogNotFound(title: string) {
  return routeData({ title }, { status: 404, headers: privateNoCacheHeaders() });
}

/** Seule une 404 explicite de la ressource principale signifie qu'elle est absente.
 * Les pannes de l'API ne doivent pas faire disparaître les fiches de l'index. */
export async function fetchCatalogDetail<T>(
  qc: QueryClient,
  queryKey: readonly unknown[],
  entity: string,
  id: string | number,
): Promise<T> {
  try {
    return await qc.fetchQuery({
      queryKey,
      queryFn: () => ssrFetch<T>(`/v1/${entity}/${encodeURIComponent(id)}/`),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const titles: Record<string, string> = {
        games: "Jeu introuvable",
        companies: "Studio introuvable",
        creators: "Créateur introuvable",
        playlists: "Playlist introuvable",
      };
      throw catalogNotFound(titles[entity] ?? "Page introuvable");
    }
    throw routeData(null, { status: 503, headers: privateNoCacheHeaders() });
  }
}

/**
 * Loader générique « détail par slug » : prefetch `/v1/{urlBase}/{slug}/` dans la
 * clé fournie par `keyFn(slug)`, puis renvoie `{ data, dehydratedState }`.
 *
 * `keyFn` est LA fonction de la queryKeys factory que le hook correspondant
 * consomme (ex. `queryKeys.games.detail`) : le loader hydrate ainsi exactement la
 * clé que `useGame` lira, sans reconstruction manuelle qui pourrait driter.
 *
 * @param keyFn   builder de queryKey de la factory (ex. `queryKeys.games.detail`)
 * @param urlBase segment d'URL API (ex. "creators", "companies", "games")
 */
export async function prefetchDetail<T>(
  keyFn: (slug: string) => readonly unknown[],
  urlBase: string,
  slug: string,
) {
  const qc = makeLoaderClient();
  const data = await fetchCatalogDetail<T>(qc, keyFn(slug), urlBase, slug);
  return { data, dehydratedState: dehydrate(qc) };
}

/**
 * Loader d'un hub taxonomy : cascade détail → jeux. Prefetch `/v1/{entity}/{slug}/`
 * (clé `detailKeyFn(slug)`) puis, si l'entité a un id,
 * `/v1/games/?{gamesParam}={id}&ordering=-created_at` (clé `gamesKeyFn(id)`).
 * `detailKeyFn`/`gamesKeyFn` sont les fonctions de la factory consommées par les
 * hooks (`queryKeys.genres.detail` / `queryKeys.games.byGenre`) → hydratation
 * alignée par construction. Renvoie `{ taxonomy, games, dehydratedState }`.
 *
 * @param detailKeyFn builder détail (ex. `queryKeys.genres.detail`)
 * @param gamesKeyFn  builder jeux-par-taxonomy (ex. `queryKeys.games.byGenre`)
 * @param entity      segment d'URL API de la taxonomy (ex. "genres")
 * @param gamesParam  param d'URL côté /v1/games/ (ex. "genre", "age_rating")
 */
export async function prefetchTaxonomyHub<T extends { id?: number }>(
  detailKeyFn: (slug: string) => readonly unknown[],
  gamesKeyFn: (id: number) => readonly unknown[],
  entity: string,
  gamesParam: string,
  slug: string,
) {
  const qc = makeLoaderClient();
  const taxonomy = await fetchCatalogDetail<T>(qc, detailKeyFn(slug), entity, slug);
  let games: Game[] = [];
  try {
    const id = taxonomy?.id;
    if (id != null) {
      const paginated = await qc.fetchQuery({
        queryKey: gamesKeyFn(id),
        queryFn: () =>
          ssrFetch<{ results: Game[] }>(`/v1/games/?${gamesParam}=${id}&ordering=-created_at`),
      });
      games = paginated.results ?? [];
    }
  } catch {
    // Conserver le détail déjà chargé si seule la liste des jeux a échoué.
    // React Query pourra redemander les jeux côté navigateur.
  }
  return { taxonomy, games, dehydratedState: dehydrate(qc) };
}

/**
 * Loader « liste complète » (pages index taxonomies) : prefetch toutes les
 * pages de `url` via `fetchAllPages` dans `queryKey` (alignée sur
 * useGenres/useTags/… → ex. `["genres","all"]`). Renvoie `{ items,
 * dehydratedState }` (items pour l'ItemList du `meta`).
 */
export async function prefetchList<T>(queryKey: readonly unknown[], url: string) {
  const qc = makeLoaderClient();
  let items: T[] = [];
  try {
    items = await qc.fetchQuery({
      queryKey,
      queryFn: () => fetchAllPages<T>(ssrFetch, url),
    });
  } catch {
    items = [];
  }
  return { items, dehydratedState: dehydrate(qc) };
}

/**
 * Loader d'une page légale : prefetch `/v1/legal/{key}/` dans `queryKeys.legal(key)`
 * — exactement la clé que `useLegalDocument(key)` lit → hydratation SSR alignée par
 * construction. Le contenu (éditable en admin) se retrouve ainsi dans le HTML
 * statique (crawlers + aperçus sociaux) au lieu du spinner client, et le `meta`
 * de la route lit `doc.title`/`doc.description` pour le `<head>`. Renvoie
 * `{ doc, dehydratedState }` (`doc: null` si l'API échoue → fallback du `meta`).
 */
export async function prefetchLegal(key: LegalDocKey) {
  const qc = makeLoaderClient();
  let doc: LegalDoc | null = null;
  try {
    doc = await qc.fetchQuery({
      queryKey: queryKeys.legal(key),
      queryFn: () => ssrFetch<LegalDoc>(`/v1/legal/${key}/`),
    });
  } catch {
    doc = null;
  }
  return { doc, dehydratedState: dehydrate(qc) };
}

/**
 * Loader de la home : prefetch (1) la 1ʳᵉ page des jeux récents — source du hero
 * featured (`useGamesInfinite({ ordering: "-created_at" })`) → le hero rend côté
 * serveur (titre + CTAs `/games/:slug`, `/franchises/:slug`, `/browse` = contenu
 * réel + maillage interne pour les crawlers, au lieu d'un skeleton vide) ;
 * (2) le détail du 1ᵉʳ jeu (slide 0 = jeu le plus récent) pour que sa description
 * soit dans le HTML SSR.
 *
 * Le shuffle Zustand des rows éditoriales reste CLIENT (ordre aléatoire → non
 * SSR-able sans mismatch d'hydratation) : la home rend donc hero + footer en SSR,
 * puis les rows s'hydratent côté client. Best-effort : une erreur API ne hard-fail
 * pas le SSR (le client refetch), on renvoie un état partiel/vide.
 */
export async function prefetchHome() {
  const qc = makeLoaderClient();
  // Miroir de `buildQueryString({ ordering: "-created_at" })` — la clé exacte que
  // construit `useGamesInfinite` (filtre unique → sérialisation triviale et stable).
  // `home-ssr.test` verrouille l'alignement clé loader ↔ hook (anti-drift, cf. #8).
  const heroQs = new URLSearchParams({ ordering: "-created_at" }).toString();
  try {
    const firstPage = await qc.fetchInfiniteQuery({
      queryKey: queryKeys.games.infinite(heroQs),
      queryFn: () => ssrFetch<{ results: Game[]; next: string | null }>(`/v1/games/?${heroQs}`),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: () => undefined,
    });
    const firstSlug = firstPage.pages[0]?.results[0]?.slug;
    if (firstSlug) {
      await qc.fetchQuery({
        queryKey: queryKeys.games.detail(firstSlug),
        queryFn: () => ssrFetch(`/v1/games/${encodeURIComponent(firstSlug)}/`),
      });
    }
  } catch {
    // SSR best-effort : le hero s'hydratera/refetchera côté client.
  }
  return { dehydratedState: dehydrate(qc) };
}

/** Ré-exporté pour les loaders (état à passer à `<HydrationBoundary state=…>`). */
export { dehydrate };
