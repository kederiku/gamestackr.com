/**
 * Tests unitaires de `pageMeta` — infra SEO consommée par ~30 routes.
 *
 * WHY : `pageMeta` émet l'ensemble complet des descripteurs meta (titre,
 *   description, OG, Twitter, canonical, robots, JSON-LD) pour chaque route.
 *   Un `meta` export React Router REMPLACE entièrement le parent → ce helper
 *   doit toujours produire le set complet. Ces tests verrouillent les branches
 *   conditionnelles documentées dans routeMeta.ts.
 */

import { SITE_URL } from "@gamestackr/constants";
import { describe, expect, it } from "vitest";
import { pageMeta } from "@/lib/routeMeta";

const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`;
const DEFAULT_OG_IMAGE_ALT = "Gamestackr — catalogue de jeux et Let's Play";
const DEFAULT_DESCRIPTION = "Votre catalogue de jeux et de walkthroughs vidéo.";

// Helpers de lecture des descripteurs
function findTitle(descriptors: ReturnType<typeof pageMeta>) {
  return descriptors.find((d) => "title" in d && typeof d.title === "string") as
    | { title: string }
    | undefined;
}

function findMeta(descriptors: ReturnType<typeof pageMeta>, name: string) {
  return descriptors.find((d) => "name" in d && d.name === name) as
    | { name: string; content: string }
    | undefined;
}

function findProperty(descriptors: ReturnType<typeof pageMeta>, property: string) {
  return descriptors.find((d) => "property" in d && d.property === property) as
    | { property: string; content: string }
    | undefined;
}

function findLink(descriptors: ReturnType<typeof pageMeta>, rel: string) {
  return descriptors.find(
    (d) => "tagName" in d && d.tagName === "link" && (d as Record<string, unknown>).rel === rel,
  ) as { tagName: string; rel: string; href: string } | undefined;
}

function findJsonLd(descriptors: ReturnType<typeof pageMeta>) {
  return descriptors.filter((d) => "script:ld+json" in d);
}

describe("pageMeta — titre", () => {
  it("title absent → 'Gamestackr' seul (sans suffixe)", () => {
    const result = pageMeta({});
    expect(findTitle(result)?.title).toBe("Gamestackr");
  });

  it("title fourni → suffixe ' — Gamestackr' appliqué", () => {
    const result = pageMeta({ title: "Hollow Knight" });
    expect(findTitle(result)?.title).toBe("Hollow Knight — Gamestackr");
  });

  it("titleAbsolute=true → titre sans suffixe", () => {
    const result = pageMeta({ title: "Gamestackr — votre catalogue", titleAbsolute: true });
    expect(findTitle(result)?.title).toBe("Gamestackr — votre catalogue");
  });

  it("og:title et twitter:title reflètent le fullTitle calculé", () => {
    const result = pageMeta({ title: "Celeste" });
    expect(findProperty(result, "og:title")?.content).toBe("Celeste — Gamestackr");
    expect(findMeta(result, "twitter:title")?.content).toBe("Celeste — Gamestackr");
  });
});

describe("pageMeta — noindex", () => {
  it("noindex:true → descriptor robots noindex present", () => {
    const result = pageMeta({ noindex: true });
    expect(findMeta(result, "robots")?.content).toBe("noindex, follow");
  });

  it("noindex absent → pas de descriptor robots", () => {
    const result = pageMeta({});
    expect(findMeta(result, "robots")).toBeUndefined();
  });

  it("noindex:false explicite → pas de descriptor robots", () => {
    const result = pageMeta({ noindex: false });
    expect(findMeta(result, "robots")).toBeUndefined();
  });
});

describe("pageMeta — canonical + og:url", () => {
  it("canonical fourni → link rel=canonical ET og:url émis", () => {
    const url = "https://gamestackr.com/games/hollow-knight";
    const result = pageMeta({ canonical: url });
    expect(findLink(result, "canonical")?.href).toBe(url);
    expect(findProperty(result, "og:url")?.content).toBe(url);
  });

  it("canonical absent → ni link rel=canonical ni og:url", () => {
    const result = pageMeta({});
    expect(findLink(result, "canonical")).toBeUndefined();
    expect(findProperty(result, "og:url")).toBeUndefined();
  });
});

describe("pageMeta — og:image dimensions", () => {
  it("image par défaut → og:image:width et og:image:height émis (1200×630)", () => {
    const result = pageMeta({});
    expect(findProperty(result, "og:image")?.content).toBe(DEFAULT_OG_IMAGE);
    expect(findProperty(result, "og:image:width")?.content).toBe("1200");
    expect(findProperty(result, "og:image:height")?.content).toBe("630");
  });

  it("ogImage custom → PAS de og:image:width/height (pas de fausses dimensions)", () => {
    const result = pageMeta({ ogImage: "https://cdn.example.com/hero.jpg" });
    expect(findProperty(result, "og:image:width")).toBeUndefined();
    expect(findProperty(result, "og:image:height")).toBeUndefined();
  });
});

describe("pageMeta — ogImageAlt (chaîne de fallback)", () => {
  it("ogImageAlt fourni → utilisé tel quel", () => {
    const result = pageMeta({
      ogImage: "https://cdn.example.com/hero.jpg",
      ogImageAlt: "Artwork officiel de Celeste",
    });
    expect(findProperty(result, "og:image:alt")?.content).toBe("Artwork officiel de Celeste");
    expect(findMeta(result, "twitter:image:alt")?.content).toBe("Artwork officiel de Celeste");
  });

  it("ogImage custom sans ogImageAlt → fullTitle comme alt", () => {
    const result = pageMeta({ title: "Celeste", ogImage: "https://cdn.example.com/hero.jpg" });
    expect(findProperty(result, "og:image:alt")?.content).toBe("Celeste — Gamestackr");
  });

  it("image par défaut sans ogImageAlt → alt de marque par défaut", () => {
    const result = pageMeta({ title: "Celeste" });
    expect(findProperty(result, "og:image:alt")?.content).toBe(DEFAULT_OG_IMAGE_ALT);
  });
});

describe("pageMeta — JSON-LD", () => {
  it("jsonLd absent → aucun script:ld+json", () => {
    const result = pageMeta({});
    expect(findJsonLd(result)).toHaveLength(0);
  });

  it("jsonLd avec 1 objet → 1 descriptor script:ld+json", () => {
    const ld = { "@type": "WebSite", name: "Gamestackr" };
    const result = pageMeta({ jsonLd: [ld] });
    const ldDescriptors = findJsonLd(result);
    expect(ldDescriptors).toHaveLength(1);
    expect((ldDescriptors[0] as Record<string, unknown>)["script:ld+json"]).toEqual(ld);
  });

  it("jsonLd avec 2 objets → 2 descriptors dans l'ordre", () => {
    const ld1 = { "@type": "VideoGame", name: "Hollow Knight" };
    const ld2 = { "@type": "BreadcrumbList", itemListElement: [] };
    const result = pageMeta({ jsonLd: [ld1, ld2] });
    const ldDescriptors = findJsonLd(result);
    expect(ldDescriptors).toHaveLength(2);
    expect((ldDescriptors[0] as Record<string, unknown>)["script:ld+json"]).toEqual(ld1);
    expect((ldDescriptors[1] as Record<string, unknown>)["script:ld+json"]).toEqual(ld2);
  });
});

describe("pageMeta — ensemble complet (contrat 'remplace, pas de merge')", () => {
  it("émet TOUJOURS title + description + og:* + twitter:* (sans paramètre optionnel)", () => {
    const result = pageMeta({});
    // Titre
    expect(findTitle(result)).toBeDefined();
    // Description
    expect(findMeta(result, "description")?.content).toBe(DEFAULT_DESCRIPTION);
    // OG obligatoires
    expect(findProperty(result, "og:title")).toBeDefined();
    expect(findProperty(result, "og:description")).toBeDefined();
    expect(findProperty(result, "og:type")?.content).toBe("website");
    expect(findProperty(result, "og:image")).toBeDefined();
    expect(findProperty(result, "og:image:alt")).toBeDefined();
    // Twitter obligatoires
    expect(findMeta(result, "twitter:card")?.content).toBe("summary_large_image");
    expect(findMeta(result, "twitter:title")).toBeDefined();
    expect(findMeta(result, "twitter:description")).toBeDefined();
    expect(findMeta(result, "twitter:image")).toBeDefined();
    expect(findMeta(result, "twitter:image:alt")).toBeDefined();
  });

  it("description personnalisée propagée à description + og:description + twitter:description", () => {
    const desc = "Metroidvania de Team Cherry, sorti en 2017.";
    const result = pageMeta({ description: desc });
    expect(findMeta(result, "description")?.content).toBe(desc);
    expect(findProperty(result, "og:description")?.content).toBe(desc);
    expect(findMeta(result, "twitter:description")?.content).toBe(desc);
  });

  it("ogType article transmis à og:type", () => {
    const result = pageMeta({ ogType: "article" });
    expect(findProperty(result, "og:type")?.content).toBe("article");
  });
});
