import {
  ApiError,
  type ApiFetch,
  type Game,
  gameDetailQuery,
  gamesInfiniteQuery,
  type LegalDoc,
  type LegalDocKey,
  queryKeys,
  type TaxonomyHub,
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
  return fetchPrimary(
    qc,
    {
      queryKey,
      queryFn: () => ssrFetch<T>(`/v1/${entity}/${encodeURIComponent(id)}/`),
    },
    entity,
  );
}

interface LoaderQuery<T> {
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
}

async function fetchPrimary<T>(
  qc: QueryClient,
  query: LoaderQuery<T>,
  entity?: string,
): Promise<T> {
  try {
    return await qc.fetchQuery(query);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const titles: Record<string, string> = {
        games: "Jeu introuvable",
        companies: "Studio introuvable",
        creators: "Créateur introuvable",
        playlists: "Playlist introuvable",
      };
      throw catalogNotFound((entity && titles[entity]) ?? "Page introuvable");
    }
    throw routeData(null, { status: 503, headers: privateNoCacheHeaders() });
  }
}

export async function prefetchDetail<T>(
  keyFn: (slug: string) => readonly unknown[],
  urlBase: string,
  slug: string,
) {
  const qc = makeLoaderClient();
  const data = await fetchCatalogDetail<T>(qc, keyFn(slug), urlBase, slug);
  return { data, dehydratedState: dehydrate(qc) };
}

/** Le détail pilote le statut HTTP. Une panne de la liste de jeux laisse
 * le titre et les métadonnées disponibles pour un nouvel essai côté client. */
export async function prefetchTaxonomyHub<T extends { id?: number }>(
  hub: TaxonomyHub<T>,
  slug: string,
) {
  const qc = makeLoaderClient();
  const taxonomy = await fetchPrimary(qc, hub.detail(ssrFetch, slug));
  let games: Game[] = [];
  if (taxonomy?.id != null) {
    const page = await qc.fetchQuery(hub.games(ssrFetch, taxonomy.id)).catch(() => null);
    games = page?.results ?? [];
  }
  return { taxonomy, games, dehydratedState: dehydrate(qc) };
}

export async function prefetchList<T>(list: (fetcher: ApiFetch) => LoaderQuery<T[]>) {
  const qc = makeLoaderClient();
  const items = await qc.fetchQuery(list(ssrFetch)).catch(() => []);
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
  try {
    const firstPage = await qc.fetchInfiniteQuery(
      gamesInfiniteQuery(ssrFetch, { ordering: "-created_at" }),
    );
    const firstSlug = firstPage.pages[0]?.results[0]?.slug;
    if (firstSlug) await qc.fetchQuery(gameDetailQuery(ssrFetch, firstSlug));
  } catch {
    // SSR best-effort : le hero s'hydratera/refetchera côté client.
  }
  return { dehydratedState: dehydrate(qc) };
}

/** Ré-exporté pour les loaders (état à passer à `<HydrationBoundary state=…>`). */
export { dehydrate };
