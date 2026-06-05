/**
 * Tests lib/taxonomyHub.ts — taxonomyHubDescription + taxonomyIndexMeta.
 *
 * Ces fonctions sont pures (pas de réseau, pas de composant) : on les importe
 * directement et on vérifie les sorties.
 */

import { SITE_URL } from "@gamestackr/constants";
import { describe, expect, it } from "vitest";
import { taxonomyHubDescription, taxonomyIndexMeta } from "@/lib/taxonomyHub";

// ---------------------------------------------------------------------------
// taxonomyHubDescription
// ---------------------------------------------------------------------------

describe("taxonomyHubDescription — prépositions FR par kind", () => {
  it("genres → 'du genre X'", () => {
    const desc = taxonomyHubDescription("genres", "Action-RPG", null, undefined);
    expect(desc).toContain("du genre Action-RPG");
  });

  it("platforms → 'sur X'", () => {
    const desc = taxonomyHubDescription("platforms", "PlayStation 5", null, undefined);
    expect(desc).toContain("sur PlayStation 5");
  });

  it("age-ratings → 'classés X'", () => {
    const desc = taxonomyHubDescription("age-ratings", "PEGI 18", null, undefined);
    expect(desc).toContain("classés PEGI 18");
  });

  it("studios → 'du studio X'", () => {
    const desc = taxonomyHubDescription("studios", "FromSoftware", null, undefined);
    expect(desc).toContain("du studio FromSoftware");
  });

  it("franchises → 'de la franchise X'", () => {
    const desc = taxonomyHubDescription("franchises", "Dark Souls", null, undefined);
    expect(desc).toContain("de la franchise Dark Souls");
  });

  it("tags → 'de type X'", () => {
    const desc = taxonomyHubDescription("tags", "Roguelike", null, undefined);
    expect(desc).toContain("de type Roguelike");
  });

  it("avec gamesCount > 1 → formule avec count et 'jeux' au pluriel", () => {
    const desc = taxonomyHubDescription("genres", "RPG", null, 42);
    expect(desc).toContain("42 jeux");
    expect(desc).toContain("du genre RPG");
  });

  it("avec gamesCount == 1 → 'jeu' au singulier", () => {
    const desc = taxonomyHubDescription("genres", "Aventure", null, 1);
    expect(desc).toContain("1 jeu");
    // Pas de "jeux" avec un s
    expect(desc).not.toMatch(/1 jeux/);
  });

  it("sans gamesCount (undefined) → formule courte sans count", () => {
    const desc = taxonomyHubDescription("platforms", "Switch", null, undefined);
    // Pas de count numérique dans la formule
    expect(desc).not.toMatch(/\d+ jeu/);
    expect(desc).toContain("sur Switch");
  });

  it("gamesCount == 0 → formule courte sans count (0 n'est pas truthy)", () => {
    const desc = taxonomyHubDescription("studios", "Studio Solo", null, 0);
    expect(desc).not.toMatch(/\d+ jeu/);
    expect(desc).toContain("du studio Studio Solo");
  });

  it("description du modèle présente → retournée telle quelle (priorité absolue)", () => {
    const custom = "Description éditoriale personnalisée du hub.";
    const desc = taxonomyHubDescription("genres", "RPG", custom, 99);
    expect(desc).toBe(custom);
  });

  it("description vide (string vide) → traitée comme absente → formule générique", () => {
    const desc = taxonomyHubDescription("genres", "RPG", "   ", 5);
    // Whitespace-only est rejeté par trim().length > 0
    expect(desc).not.toBe("   ");
    expect(desc).toContain("du genre RPG");
  });
});

// ---------------------------------------------------------------------------
// taxonomyIndexMeta — helpers pour inspecter les descripteurs
// ---------------------------------------------------------------------------

function findTitle(descriptors: ReturnType<typeof taxonomyIndexMeta>): string | undefined {
  const d = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
  return d?.title;
}

function findCanonical(descriptors: ReturnType<typeof taxonomyIndexMeta>): string | undefined {
  const d = descriptors.find(
    (d) =>
      (d as { tagName?: string; rel?: string }).tagName === "link" &&
      (d as { rel?: string }).rel === "canonical",
  ) as { href?: string } | undefined;
  return d?.href;
}

function findJsonLd(descriptors: ReturnType<typeof taxonomyIndexMeta>): object[] {
  return descriptors
    .filter((d) => "script:ld+json" in d)
    .map((d) => (d as Record<string, unknown>)["script:ld+json"] as object);
}

// ---------------------------------------------------------------------------
// taxonomyIndexMeta — platforms
// ---------------------------------------------------------------------------

describe("taxonomyIndexMeta — platforms", () => {
  const items = [
    { name: "PlayStation 5", slug: "ps5" },
    { name: "Xbox Series X", slug: "xbox-series-x" },
    { name: "Nintendo Switch", slug: "switch" },
  ];

  it("produit le titre 'Plateformes — Gamestackr'", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "platforms", items });
    expect(findTitle(descriptors)).toBe("Plateformes — Gamestackr");
  });

  it("canonical = https://gamestackr.com/platforms", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "platforms", items });
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/platforms`);
  });

  it("émet un CollectionPage avec ItemList utilisant `name`", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "platforms", items });
    const jsonLds = findJsonLd(descriptors);
    const collection = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "CollectionPage",
    ) as Record<string, unknown> | undefined;

    expect(collection).toBeDefined();
    const mainEntity = collection?.mainEntity as Record<string, unknown> | undefined;
    expect(mainEntity?.["@type"]).toBe("ItemList");
    expect(mainEntity?.numberOfItems).toBe(3);

    const elements = mainEntity?.itemListElement as Array<Record<string, unknown>>;
    expect(elements[0]?.name).toBe("PlayStation 5");
    expect(elements[0]?.url).toBe(`${SITE_URL}/platforms/ps5`);
  });

  it("émet un BreadcrumbList", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "platforms", items });
    const jsonLds = findJsonLd(descriptors);
    const breadcrumb = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "BreadcrumbList",
    );
    expect(breadcrumb).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// taxonomyIndexMeta — age-ratings (items avec `label` et non `name`)
// ---------------------------------------------------------------------------

describe("taxonomyIndexMeta — age-ratings", () => {
  const items = [
    { label: "PEGI 3", slug: "pegi-3" },
    { label: "PEGI 18", slug: "pegi-18" },
    { label: "ESRB M", slug: "esrb-m" },
  ];

  it("produit le titre 'Classifications — Gamestackr'", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "age-ratings", items });
    expect(findTitle(descriptors)).toBe("Classifications — Gamestackr");
  });

  it("canonical = https://gamestackr.com/age-ratings", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "age-ratings", items });
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/age-ratings`);
  });

  it("ItemList utilise `label` (fallback quand `name` absent) pour les age-ratings", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "age-ratings", items });
    const jsonLds = findJsonLd(descriptors);
    const collection = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "CollectionPage",
    ) as Record<string, unknown> | undefined;

    const mainEntity = collection?.mainEntity as Record<string, unknown> | undefined;
    const elements = mainEntity?.itemListElement as Array<Record<string, unknown>>;

    // L'implémentation fait `it.name ?? it.label ?? ""` — pour les age-ratings
    // qui n'ont pas de `name`, c'est `label` qui doit être utilisé.
    expect(elements[0]?.name).toBe("PEGI 3");
    expect(elements[1]?.name).toBe("PEGI 18");
    expect(elements[0]?.url).toBe(`${SITE_URL}/age-ratings/pegi-3`);
  });

  it("émet un BreadcrumbList avec lien vers /age-ratings", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "age-ratings", items });
    const jsonLds = findJsonLd(descriptors);
    const breadcrumb = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "BreadcrumbList",
    ) as Record<string, unknown> | undefined;

    expect(breadcrumb).toBeDefined();
    const elements = breadcrumb?.itemListElement as Array<Record<string, unknown>>;
    const ageRatingsItem = elements.find(
      (e) => typeof e.item === "string" && e.item.endsWith("/age-ratings"),
    );
    expect(ageRatingsItem).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// taxonomyIndexMeta — franchises
// ---------------------------------------------------------------------------

describe("taxonomyIndexMeta — franchises", () => {
  const items = [
    { name: "Dark Souls", slug: "dark-souls" },
    { name: "Zelda", slug: "zelda" },
  ];

  it("produit le titre 'Franchises — Gamestackr'", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "franchises", items });
    expect(findTitle(descriptors)).toBe("Franchises — Gamestackr");
  });

  it("canonical = https://gamestackr.com/franchises", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "franchises", items });
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/franchises`);
  });

  it("ItemList utilise `name` pour les franchises", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "franchises", items });
    const jsonLds = findJsonLd(descriptors);
    const collection = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "CollectionPage",
    ) as Record<string, unknown> | undefined;

    const mainEntity = collection?.mainEntity as Record<string, unknown> | undefined;
    const elements = mainEntity?.itemListElement as Array<Record<string, unknown>>;
    expect(elements[0]?.name).toBe("Dark Souls");
    expect(elements[0]?.url).toBe(`${SITE_URL}/franchises/dark-souls`);
  });
});

// ---------------------------------------------------------------------------
// taxonomyIndexMeta — studios
// ---------------------------------------------------------------------------

describe("taxonomyIndexMeta — studios", () => {
  const items = [
    { name: "FromSoftware", slug: "fromsoftware" },
    { name: "Nintendo", slug: "nintendo" },
  ];

  it("produit le titre 'Studios — Gamestackr'", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "studios", items });
    expect(findTitle(descriptors)).toBe("Studios — Gamestackr");
  });

  it("canonical = https://gamestackr.com/studios", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "studios", items });
    expect(findCanonical(descriptors)).toBe(`${SITE_URL}/studios`);
  });

  it("émet CollectionPage + BreadcrumbList", () => {
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "studios", items });
    const jsonLds = findJsonLd(descriptors);
    const types = jsonLds.map((ld) => (ld as { "@type"?: string })["@type"]);
    expect(types).toContain("CollectionPage");
    expect(types).toContain("BreadcrumbList");
  });

  it("items sans slug sont exclus du ItemList", () => {
    const itemsWithGap = [
      { name: "FromSoftware", slug: "fromsoftware" },
      { name: "Sans slug" /* pas de slug */ },
      { name: "Nintendo", slug: "nintendo" },
    ];
    const descriptors = taxonomyIndexMeta({ taxonomyKind: "studios", items: itemsWithGap });
    const jsonLds = findJsonLd(descriptors);
    const collection = jsonLds.find(
      (ld) => (ld as { "@type"?: string })["@type"] === "CollectionPage",
    ) as Record<string, unknown> | undefined;

    const mainEntity = collection?.mainEntity as Record<string, unknown> | undefined;
    // Seuls les 2 items avec slug sont dans l'ItemList.
    expect(mainEntity?.numberOfItems).toBe(2);
  });
});
