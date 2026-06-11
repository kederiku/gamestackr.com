/**
 * Tests packages/api-client — fetchAllPages, extractRelativePath, hasSlug, requireSlug.
 *
 * fetchAllPages alimente toutes les taxonomies (genres, tags, franchises, plateformes,
 * pays, age-ratings, sociétés) : une régression tronquerait silencieusement le catalogue.
 * Les helpers hasSlug/requireSlug sécurisent la navigation vers les URLs de détail.
 */

import { extractRelativePath, fetchAllPages, hasSlug, requireSlug } from "@gamestackr/api-client";
import { describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Helpers de fabrication d'un fetcher paginé bouchonné
// ---------------------------------------------------------------------------

interface Page<T> {
  results: T[];
  next: string | null;
}

/** Crée un fetcher stub renvoyant des pages prédéfinies selon le path. */
function makeFetcher<T>(pages: Record<string, Page<T>>) {
  return vi.fn(async (path: string) => {
    if (!(path in pages)) {
      throw new Error(`Fetcher stub : path inconnu "${path}"`);
    }
    return pages[path] as unknown as ReturnType<typeof makeFetcher>;
  }) as unknown as (path: string) => Promise<unknown>;
}

// ---------------------------------------------------------------------------
// fetchAllPages
// ---------------------------------------------------------------------------

describe("fetchAllPages", () => {
  it("retourne les résultats d'une page unique (next=null)", async () => {
    const fetcher = makeFetcher({
      "/v1/genres/": { results: ["action", "rpg"], next: null },
    });
    const result = await fetchAllPages<string>(fetcher as never, "/v1/genres/");
    expect(result).toEqual(["action", "rpg"]);
  });

  it("concatène les résultats de plusieurs pages en suivant next", async () => {
    const fetcher = makeFetcher({
      "/v1/genres/": {
        results: ["action"],
        next: "https://api.example.com/v1/genres/?page=2",
      },
      "/v1/genres/?page=2": {
        results: ["rpg"],
        next: "https://api.example.com/v1/genres/?page=3",
      },
      "/v1/genres/?page=3": { results: ["strategy"], next: null },
    });
    const result = await fetchAllPages<string>(fetcher as never, "/v1/genres/");
    expect(result).toEqual(["action", "rpg", "strategy"]);
  });

  it("convertit les next absolus via extractRelativePath (le fetcher reçoit pathname+search)", async () => {
    const fetcher = makeFetcher({
      "/v1/tags/": {
        results: [1],
        next: "https://api.gamestackr.com/v1/tags/?page=2&limit=100",
      },
      "/v1/tags/?page=2&limit=100": { results: [2], next: null },
    });
    const result = await fetchAllPages<number>(fetcher as never, "/v1/tags/");
    expect(result).toEqual([1, 2]);
  });

  it("s'arrête proprement sur next=null", async () => {
    const fetcher = makeFetcher({
      "/v1/platforms/": { results: ["PS5", "Switch"], next: null },
    });
    const result = await fetchAllPages<string>(fetcher as never, "/v1/platforms/");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(2);
  });

  it("garde-fou anti-boucle : s'arrête si next pointe vers une URL déjà visitée", async () => {
    // Pagination cassée : la 2e page renvoie un next qui pointe vers la 1ère
    const fetcher = makeFetcher({
      "/v1/broken/": {
        results: ["a"],
        next: "https://api.example.com/v1/broken/",
      },
    });
    const result = await fetchAllPages<string>(fetcher as never, "/v1/broken/");
    // Ne doit pas boucler indéfiniment et retourner ce qui a été collecté
    expect(result).toEqual(["a"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("plafond MAX_PAGES=100 : s'arrête après 100 appels si next est toujours différent", async () => {
    let callCount = 0;
    const infiniteFetcher = vi.fn(async (_path: string) => {
      callCount++;
      return { results: [callCount], next: `/v1/inf/?page=${callCount + 1}` };
    }) as never;

    const result = await fetchAllPages<number>(infiniteFetcher, "/v1/inf/");
    expect(callCount).toBe(100);
    expect(result).toHaveLength(100);
  });

  it("retourne un tableau vide si la première page n'a pas de résultats", async () => {
    const fetcher = makeFetcher({
      "/v1/empty/": { results: [], next: null },
    });
    const result = await fetchAllPages<string>(fetcher as never, "/v1/empty/");
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// extractRelativePath
// ---------------------------------------------------------------------------

describe("extractRelativePath", () => {
  it("extrait pathname+search d'une URL absolue", () => {
    expect(extractRelativePath("https://api.gamestackr.com/v1/genres/?page=2")).toBe(
      "/v1/genres/?page=2",
    );
  });

  it("extrait le pathname seul d'une URL sans query string", () => {
    expect(extractRelativePath("https://api.gamestackr.com/v1/genres/")).toBe("/v1/genres/");
  });

  it("renvoie la chaîne telle quelle si elle n'est pas parsable comme URL absolue", () => {
    expect(extractRelativePath("/v1/genres/?page=2")).toBe("/v1/genres/?page=2");
    expect(extractRelativePath("not-a-url")).toBe("not-a-url");
  });

  it("préserve les paramètres multiples de query string", () => {
    expect(
      extractRelativePath("https://api.example.com/v1/tags/?page=3&limit=50&ordering=name"),
    ).toBe("/v1/tags/?page=3&limit=50&ordering=name");
  });
});

// ---------------------------------------------------------------------------
// hasSlug
// ---------------------------------------------------------------------------

describe("hasSlug", () => {
  it("retourne true quand slug est une chaîne non vide", () => {
    expect(hasSlug({ slug: "hollow-knight", id: 1 })).toBe(true);
  });

  it("retourne false quand slug est une chaîne vide", () => {
    expect(hasSlug({ slug: "", id: 1 })).toBe(false);
  });

  it("retourne false quand slug est undefined", () => {
    const item: { slug?: string; id: number } = { id: 1 };
    expect(hasSlug(item)).toBe(false);
  });

  it("affine le type (narrowing) : après hasSlug, slug est typé string", () => {
    const item: { slug?: string; name: string } = { slug: "celeste", name: "Celeste" };
    if (hasSlug(item)) {
      // TypeScript ne devrait pas se plaindre du .toUpperCase() ici
      expect(item.slug.toUpperCase()).toBe("CELESTE");
    } else {
      expect.fail("hasSlug devrait être true");
    }
  });
});

// ---------------------------------------------------------------------------
// requireSlug
// ---------------------------------------------------------------------------

describe("requireSlug", () => {
  it("retourne le slug quand il est présent", () => {
    expect(requireSlug({ slug: "the-witcher-3", id: 10 })).toBe("the-witcher-3");
  });

  it("throw quand slug est absent", () => {
    const item: { slug?: string; id: number } = { id: 10 };
    expect(() => requireSlug(item)).toThrow("Item without slug");
  });

  it("throw quand slug est une chaîne vide", () => {
    expect(() => requireSlug({ slug: "", id: 10 })).toThrow("Item without slug");
  });
});
