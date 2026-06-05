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
 */

import { SITE_URL } from "@gamestackr/constants";
import { describe, expect, it } from "vitest";
import { meta as ageRatingsMeta } from "@/routes/age-ratings";
import { meta as franchisesMeta } from "@/routes/franchises";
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
