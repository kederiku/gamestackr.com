/**
 * Tests des exports `meta` des routes migrées en React Router 7 framework mode.
 *
 * Toutes ces fonctions sont PURES (prennent { data, params }, renvoient
 * MetaDescriptor[]) → on les importe directement sans rendre la route.
 * Pattern calqué sur taxonomy-hub.test.tsx (cf. genreMeta({ … } as never)).
 *
 * Routes couvertes :
 *   - not-found.tsx          → meta()
 *   - platforms.tsx          → meta({ data })
 *   - age-ratings.tsx        → meta({ data })
 *   - franchises.tsx         → meta({ data })
 *   - studios.tsx            → meta({ data })
 *   - games.$slug.tsx        → meta({ data })
 */

import { SITE_URL } from "@gamestackr/constants";
import { describe, expect, it } from "vitest";
import { meta as ageRatingsMeta } from "@/routes/age-ratings";
import { meta as franchisesMeta } from "@/routes/franchises";
import { meta as gameSlugMeta } from "@/routes/games.$slug";
import { meta as notFoundMeta } from "@/routes/not-found";
import { meta as platformsMeta } from "@/routes/platforms";
import { meta as studiosMeta } from "@/routes/studios";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Descriptors = ReturnType<typeof notFoundMeta>;

function findTitle(descriptors: Descriptors): string | undefined {
  const d = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
  return d?.title;
}

function findCanonical(descriptors: Descriptors): string | undefined {
  const d = descriptors.find(
    (d) =>
      (d as { tagName?: string }).tagName === "link" && (d as { rel?: string }).rel === "canonical",
  ) as { href?: string } | undefined;
  return d?.href;
}

function findJsonLdTypes(descriptors: Descriptors): string[] {
  return descriptors
    .filter((d) => "script:ld+json" in d)
    .map((d) => ((d as Record<string, unknown>)["script:ld+json"] as { "@type"?: string })["@type"])
    .filter((t): t is string => Boolean(t));
}

// ---------------------------------------------------------------------------
// not-found.tsx
// ---------------------------------------------------------------------------

describe("not-found meta()", () => {
  it("produit le titre 'Page introuvable — Gamestackr'", () => {
    const descriptors = notFoundMeta();
    expect(findTitle(descriptors)).toBe("Page introuvable — Gamestackr");
  });

  it("pas de canonical (page d'erreur, ne doit pas être indexée comme URL stable)", () => {
    const descriptors = notFoundMeta();
    expect(findCanonical(descriptors)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// platforms.tsx  (items avec `name`)
// ---------------------------------------------------------------------------

describe("platforms meta({ data })", () => {
  const items = [
    { name: "PlayStation 5", slug: "ps5" },
    { name: "Xbox Series X", slug: "xbox-series-x" },
  ];

  it("produit le titre 'Plateformes — Gamestackr'", () => {
    const descriptors = platformsMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findTitle(descriptors)).toBe("Plateformes — Gamestackr");
  });

  it("canonical https://gamestackr.com/platforms", () => {
    const descriptors = platformsMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/platforms`);
  });

  it("émet CollectionPage + BreadcrumbList", () => {
    const descriptors = platformsMeta({ data: { items, dehydratedState: undefined } } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("CollectionPage");
    expect(types).toContain("BreadcrumbList");
  });

  it("data absent (loader sans données) → fallback items vide, pas d'exception", () => {
    const descriptors = platformsMeta({ data: undefined } as never);
    // Doit produire un titre valide sans planter
    expect(findTitle(descriptors)).toBe("Plateformes — Gamestackr");
    expect(findJsonLdTypes(descriptors)).toContain("CollectionPage");
  });
});

// ---------------------------------------------------------------------------
// age-ratings.tsx  (items avec `label`)
// ---------------------------------------------------------------------------

describe("age-ratings meta({ data })", () => {
  const items = [
    { label: "PEGI 3", slug: "pegi-3" },
    { label: "PEGI 18", slug: "pegi-18" },
    { label: "ESRB M", slug: "esrb-m" },
  ];

  it("produit le titre 'Classifications — Gamestackr'", () => {
    const descriptors = ageRatingsMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findTitle(descriptors)).toBe("Classifications — Gamestackr");
  });

  it("canonical https://gamestackr.com/age-ratings", () => {
    const descriptors = ageRatingsMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/age-ratings`);
  });

  it("ItemList contient les labels (fallback name ?? label)", () => {
    const descriptors = ageRatingsMeta({ data: { items, dehydratedState: undefined } } as never);
    const jsonLds = descriptors
      .filter((d) => "script:ld+json" in d)
      .map((d) => (d as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);
    const collection = jsonLds.find((ld) => ld["@type"] === "CollectionPage");
    const mainEntity = collection?.mainEntity as Record<string, unknown> | undefined;
    const elements = mainEntity?.itemListElement as Array<Record<string, unknown>>;
    expect(elements[0]?.name).toBe("PEGI 3");
    expect(elements[2]?.name).toBe("ESRB M");
  });

  it("émet CollectionPage + BreadcrumbList", () => {
    const descriptors = ageRatingsMeta({ data: { items, dehydratedState: undefined } } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("CollectionPage");
    expect(types).toContain("BreadcrumbList");
  });
});

// ---------------------------------------------------------------------------
// franchises.tsx  (items avec `name`)
// ---------------------------------------------------------------------------

describe("franchises meta({ data })", () => {
  const items = [
    { name: "Dark Souls", slug: "dark-souls" },
    { name: "Zelda", slug: "zelda" },
  ];

  it("produit le titre 'Franchises — Gamestackr'", () => {
    const descriptors = franchisesMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findTitle(descriptors)).toBe("Franchises — Gamestackr");
  });

  it("canonical https://gamestackr.com/franchises", () => {
    const descriptors = franchisesMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/franchises`);
  });

  it("émet CollectionPage + BreadcrumbList", () => {
    const descriptors = franchisesMeta({ data: { items, dehydratedState: undefined } } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("CollectionPage");
    expect(types).toContain("BreadcrumbList");
  });
});

// ---------------------------------------------------------------------------
// studios.tsx  (items avec `name`)
// ---------------------------------------------------------------------------

describe("studios meta({ data })", () => {
  const items = [
    { name: "FromSoftware", slug: "fromsoftware" },
    { name: "Nintendo", slug: "nintendo" },
  ];

  it("produit le titre 'Studios — Gamestackr'", () => {
    const descriptors = studiosMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findTitle(descriptors)).toBe("Studios — Gamestackr");
  });

  it("canonical https://gamestackr.com/studios", () => {
    const descriptors = studiosMeta({ data: { items, dehydratedState: undefined } } as never);
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/studios`);
  });

  it("émet CollectionPage + BreadcrumbList", () => {
    const descriptors = studiosMeta({ data: { items, dehydratedState: undefined } } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("CollectionPage");
    expect(types).toContain("BreadcrumbList");
  });
});

// ---------------------------------------------------------------------------
// games.$slug.tsx  (fiche jeu — page la plus crawlée)
// ---------------------------------------------------------------------------

describe("games.$slug meta({ data })", () => {
  /**
   * Jeu vraiment minimal : aucune donnée qui génère une FAQ
   * (pas de first_release_year, pas de genres, pas de studios, pas de releases).
   * buildGameFAQ retourne [] → pas de FAQPage JSON-LD.
   */
  const minimalGame = {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    description: null,
    category: "MAIN_GAME",
    first_release_year: null,
    genres: [],
    franchises: [],
    assets: [],
    companies: [],
    releases: [],
    age_ratings: [],
    tags: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2017-02-24T00:00:00Z",
  };

  it("data absent → fallback 'Jeu introuvable — Gamestackr' sans canonical", () => {
    const descriptors = gameSlugMeta({ data: undefined } as never);
    expect(findTitle(descriptors)).toBe("Jeu introuvable — Gamestackr");
    expect(findCanonical(descriptors)).toBeUndefined();
  });

  it("jeu null → fallback 'Jeu introuvable — Gamestackr'", () => {
    const descriptors = gameSlugMeta({ data: { game: null, dehydratedState: undefined } } as never);
    expect(findTitle(descriptors)).toBe("Jeu introuvable — Gamestackr");
  });

  it("cas nominal → title = nom du jeu suffixé", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    expect(findTitle(descriptors)).toBe("Hollow Knight — Gamestackr");
  });

  it("cas nominal → canonical /games/<slug>", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/games/hollow-knight`);
  });

  it("cas nominal → ogType article", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    const ogType = descriptors.find((d) => (d as { property?: string }).property === "og:type") as
      | { content?: string }
      | undefined;
    expect(ogType?.content).toBe("article");
  });

  it("image OG : asset type HERO prioritaire", () => {
    const gameWithAssets = {
      ...minimalGame,
      assets: [
        { type: "COVER", image: "https://cdn.example.com/cover.jpg" },
        { type: "HERO", image: "https://cdn.example.com/hero.jpg" },
      ],
    };
    const descriptors = gameSlugMeta({
      data: { game: gameWithAssets, dehydratedState: undefined },
    } as never);
    const ogImage = descriptors.find((d) => (d as { property?: string }).property === "og:image") as
      | { content?: string }
      | undefined;
    expect(ogImage?.content).toBe("https://cdn.example.com/hero.jpg");
  });

  it("image OG : premier asset quand pas de HERO", () => {
    const gameWithCoverOnly = {
      ...minimalGame,
      assets: [{ type: "COVER", image: "https://cdn.example.com/cover.jpg" }],
    };
    const descriptors = gameSlugMeta({
      data: { game: gameWithCoverOnly, dehydratedState: undefined },
    } as never);
    const ogImage = descriptors.find((d) => (d as { property?: string }).property === "og:image") as
      | { content?: string }
      | undefined;
    expect(ogImage?.content).toBe("https://cdn.example.com/cover.jpg");
  });

  it("image OG : image de marque par défaut quand aucun asset", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    const ogImage = descriptors.find((d) => (d as { property?: string }).property === "og:image") as
      | { content?: string }
      | undefined;
    // Image de marque par défaut (og-default.png).
    expect(ogImage?.content).toContain("og-default.png");
    // Les dimensions déclarées uniquement pour l'image par défaut.
    const ogWidth = descriptors.find(
      (d) => (d as { property?: string }).property === "og:image:width",
    );
    expect(ogWidth).toBeDefined();
  });

  it("description null → fallback '<nom> — fiche, plateformes et Let's Play'", () => {
    const descriptors = gameSlugMeta({
      data: { game: { ...minimalGame, description: null }, dehydratedState: undefined },
    } as never);
    const desc = descriptors.find((d) => (d as { name?: string }).name === "description") as
      | { content?: string }
      | undefined;
    expect(desc?.content).toBe("Hollow Knight — fiche, plateformes et Let's Play sur Gamestackr.");
  });

  it("description fournie → utilisée telle quelle", () => {
    const gameWithDesc = { ...minimalGame, description: "Un metroidvania indé légendaire." };
    const descriptors = gameSlugMeta({
      data: { game: gameWithDesc, dehydratedState: undefined },
    } as never);
    const desc = descriptors.find((d) => (d as { name?: string }).name === "description") as
      | { content?: string }
      | undefined;
    expect(desc?.content).toBe("Un metroidvania indé légendaire.");
  });

  it("breadcrumb sans franchise : Accueil > Catalogue > Jeu", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    const ldJsons = descriptors
      .filter((d) => "script:ld+json" in d)
      .map((d) => (d as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);
    const breadcrumb = ldJsons.find((ld) => ld["@type"] === "BreadcrumbList");
    expect(breadcrumb).toBeDefined();
    const items = breadcrumb?.itemListElement as Array<{ name: string }>;
    expect(items.map((i) => i.name)).toEqual(["Accueil", "Catalogue", "Hollow Knight"]);
  });

  it("breadcrumb avec franchise : franchise insérée entre Catalogue et le jeu", () => {
    const gameWithFranchise = {
      ...minimalGame,
      franchises: [{ id: 1, name: "Hollow Knight", slug: "hollow-knight" }],
    };
    const descriptors = gameSlugMeta({
      data: { game: gameWithFranchise, dehydratedState: undefined },
    } as never);
    const ldJsons = descriptors
      .filter((d) => "script:ld+json" in d)
      .map((d) => (d as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);
    const breadcrumb = ldJsons.find((ld) => ld["@type"] === "BreadcrumbList");
    const items = breadcrumb?.itemListElement as Array<{ name: string }>;
    expect(items.map((i) => i.name)).toEqual([
      "Accueil",
      "Catalogue",
      "Hollow Knight",
      "Hollow Knight",
    ]);
  });

  it("JSON-LD : VideoGame + BreadcrumbList toujours présents", () => {
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("VideoGame");
    expect(types).toContain("BreadcrumbList");
  });

  it("JSON-LD : FAQPage absente pour un jeu minimal sans données FAQ", () => {
    // buildGameFAQ retourne [] si aucune donnée (pas de release_date, de
    // plateformes, de studios, de genres, de classifications) → pas de FAQPage.
    const descriptors = gameSlugMeta({
      data: { game: minimalGame, dehydratedState: undefined },
    } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).not.toContain("FAQPage");
  });

  it("JSON-LD : FAQPage présente quand le jeu a des données FAQ (ex: first_release_year)", () => {
    // first_release_year + genres génèrent des Q/R → FAQPage doit apparaître.
    const gameWithFaqData = {
      ...minimalGame,
      first_release_year: 2017,
      genres: [{ id: 1, name: "Metroidvania", slug: "metroidvania" }],
    };
    const descriptors = gameSlugMeta({
      data: { game: gameWithFaqData, dehydratedState: undefined },
    } as never);
    const types = findJsonLdTypes(descriptors);
    expect(types).toContain("FAQPage");
  });
});
