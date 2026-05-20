/**
 * Tests approfondis des utilitaires lib/ pour couvrir branches + functions
 * encore non testées (greeting selon heure, gameCategoryLabels enum complet,
 * schemas.ts builders, duration edge cases).
 */

import { describe, expect, it, vi } from "vitest";
import { CATEGORY_LABELS_FR, gameCategoryLabel } from "@/lib/gameCategoryLabels";
import { formatRelative } from "@/lib/dates";
import { formatDuration, formatDurationLong } from "@/lib/duration";
import { getGreeting } from "@/lib/greeting";
import {
  buildBreadcrumbList,
  buildOrganizationSchema,
  buildPersonSchema,
  buildVideoGameSchema,
  buildVideoObjectSchema,
  buildWebSiteSchema,
} from "@/lib/schemas";
import { colorFromString } from "@/lib/colors";

describe("getGreeting — toutes les tranches horaires (branches)", () => {
  it("retourne 'Bonne nuit' avant 6h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 3, 0, 0));
    expect(getGreeting()).toBe("Bonne nuit");
    vi.useRealTimers();
  });

  it("retourne 'Bonjour' entre 6h et midi", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 9, 0, 0));
    expect(getGreeting()).toBe("Bonjour");
    vi.useRealTimers();
  });

  it("retourne 'Bon après-midi' entre 12h et 18h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 14, 0, 0));
    expect(getGreeting()).toBe("Bon après-midi");
    vi.useRealTimers();
  });

  it("retourne 'Bonsoir' à partir de 18h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 20, 0, 0));
    expect(getGreeting()).toBe("Bonsoir");
    vi.useRealTimers();
  });
});

describe("gameCategoryLabel — enum complet", () => {
  it("mappe les 5 catégories canoniques", () => {
    expect(gameCategoryLabel("MAIN_GAME")).toBe("Jeu");
    expect(gameCategoryLabel("DLC")).toBe("DLC");
    expect(gameCategoryLabel("EXPANSION")).toBe("Extension");
    expect(gameCategoryLabel("REMAKE")).toBe("Remake");
    expect(gameCategoryLabel("COLLECTION")).toBe("Collection");
  });

  it("retourne '' pour null/undefined", () => {
    expect(gameCategoryLabel(null)).toBe("");
    expect(gameCategoryLabel(undefined)).toBe("");
  });

  it("fallback sur la valeur brute pour une catégorie inconnue", () => {
    // Cast pour bypasser le type union — simule une nouvelle catégorie
    // backend non encore mappée.
    expect(gameCategoryLabel("UNKNOWN_KIND" as never)).toBe("UNKNOWN_KIND");
  });

  it("exposes CATEGORY_LABELS_FR exhaustif", () => {
    expect(Object.keys(CATEGORY_LABELS_FR).length).toBe(5);
  });
});

describe("formatDuration — edge cases", () => {
  it("retourne '0s' pour 0 ou négatif", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(-10)).toBe("0s");
  });

  it("formate les secondes uniquement", () => {
    expect(formatDuration(45)).toBe("45s");
  });

  it("formate les minutes + secondes", () => {
    expect(formatDuration(125)).toBe("2m 5s");
  });

  it("formate les minutes seulement quand secondes = 0", () => {
    expect(formatDuration(120)).toBe("2m");
  });

  it("formate les heures + minutes", () => {
    expect(formatDuration(3 * 3600 + 30 * 60)).toBe("3h 30m");
  });

  it("formate les heures seulement quand minutes = 0", () => {
    expect(formatDuration(3 * 3600)).toBe("3h");
  });
});

describe("formatDurationLong — sans secondes", () => {
  it("retourne '0 min' pour 0 ou négatif", () => {
    expect(formatDurationLong(0)).toBe("0 min");
    expect(formatDurationLong(-5)).toBe("0 min");
  });

  it("minimum '1 min' pour durée sous une minute", () => {
    expect(formatDurationLong(30)).toBe("1 min");
  });

  it("formate les minutes", () => {
    expect(formatDurationLong(15 * 60)).toBe("15 min");
  });

  it("formate les heures + minutes", () => {
    expect(formatDurationLong(2 * 3600 + 15 * 60)).toBe("2h 15min");
  });

  it("formate les heures seulement", () => {
    expect(formatDurationLong(3 * 3600)).toBe("3h");
  });
});

describe("formatRelative — branches dates", () => {
  it("retourne '' si undefined", () => {
    expect(formatRelative(undefined)).toBe("");
  });

  it("retourne '' si chaîne invalide", () => {
    expect(formatRelative("garbage")).toBe("");
  });

  it("retourne un texte 'il y a X' pour une date passée", () => {
    const iso = new Date(Date.now() - 60 * 60_000).toISOString();
    const result = formatRelative(iso);
    expect(result).toMatch(/il y a/i);
  });
});

describe("colorFromString — déterminisme", () => {
  it("mêmes slugs → mêmes couleurs (stable)", () => {
    const c1 = colorFromString("hollow-knight");
    const c2 = colorFromString("hollow-knight");
    expect(c1).toEqual(c2);
  });

  it("slugs différents → couleurs probablement différentes", () => {
    const c1 = colorFromString("hollow-knight");
    const c2 = colorFromString("the-witcher");
    expect(c1.from).not.toBe(c2.from);
  });

  it("chaîne vide → couleur valide", () => {
    const c = colorFromString("");
    expect(c.from).toMatch(/^hsl\(/);
    expect(c.to).toMatch(/^hsl\(/);
  });
});

describe("schemas.ts — JSON-LD builders (branches)", () => {
  it("buildVideoGameSchema avec données complètes", () => {
    const game = {
      name: "Hollow Knight",
      description: "Metroidvania",
      assets: [{ type: "HERO", image: "https://cdn/hero.jpg" }],
      genres: [{ name: "Metroidvania" }, { name: "Indie" }],
      companies: [
        { role: "DEVELOPER", company: { name: "Team Cherry" } },
        { role: "PUBLISHER", company: { name: "Team Cherry" } },
      ],
      releases: [
        { release_date: "2017-02-24", platform: { name: "PC" } },
        { release_date: "2018-06-12", platform: { name: "Switch" } },
      ],
      first_release_year: 2017,
      age_ratings: [{ age_rating: { label: "PEGI 12" } }],
    };
    const schema = buildVideoGameSchema(game as never, "https://example.com/games/hk");
    expect(schema["@type"]).toBe("VideoGame");
    expect(schema.name).toBe("Hollow Knight");
    expect(schema.author).toHaveLength(1);
    expect(schema.publisher).toHaveLength(1);
    expect(schema.datePublished).toBe("2017-02-24");
    expect(schema.contentRating).toBe("PEGI 12");
    expect(schema.gamePlatform).toHaveLength(2);
  });

  it("buildVideoGameSchema avec données minimales (branches fallback)", () => {
    const game = {
      name: "Minimal",
      description: null,
      assets: [],
      genres: [],
      companies: [],
      releases: [],
      first_release_year: null,
      age_ratings: [],
    };
    const schema = buildVideoGameSchema(game as never, "https://example.com/x");
    expect(schema["@type"]).toBe("VideoGame");
    expect(schema.author).toBeUndefined();
    expect(schema.publisher).toBeUndefined();
    expect(schema.datePublished).toBeUndefined();
    expect(schema.contentRating).toBeFalsy();
  });

  it("buildOrganizationSchema avec parent + sameAs + country", () => {
    const company = {
      name: "Team Cherry",
      description: "Studio indé",
      logo_url: "https://cdn/logo.png",
      founded_year: 2014,
      country: { name: "Australie", code: "AU" },
      parent: { name: "Big Group" },
      external_links: [
        { kind: "WIKIPEDIA", url: "https://wiki/tc" },
        { kind: "TWITTER", url: "https://twitter/tc" },
        { kind: "OTHER", url: "https://other" },
      ],
    };
    const schema = buildOrganizationSchema(company as never, "https://example.com/studio/tc");
    expect(schema["@type"]).toBe("Organization");
    expect(schema.parentOrganization).toBeTruthy();
    expect(schema.sameAs).toHaveLength(2);
    expect(schema.address).toBeTruthy();
    expect(schema.foundingDate).toBe("2014");
  });

  it("buildOrganizationSchema sans optionnels", () => {
    const company = {
      name: "Solo",
      description: null,
      logo_url: null,
      founded_year: null,
      country: null,
      parent: null,
      external_links: [],
    };
    const schema = buildOrganizationSchema(company as never, "https://example.com/solo");
    expect(schema.parentOrganization).toBeUndefined();
    expect(schema.sameAs).toBeUndefined();
    expect(schema.address).toBeUndefined();
  });

  it("buildPersonSchema avec/sans channel_url", () => {
    const withChannel = buildPersonSchema(
      { name: "Squeezie", avatar_url: "https://avatar.jpg", channel_url: "https://yt" } as never,
      "https://example.com/c/squeezie",
    );
    expect(withChannel.sameAs).toEqual(["https://yt"]);

    const noChannel = buildPersonSchema(
      { name: "Solo", avatar_url: null, channel_url: null } as never,
      "https://example.com/c/solo",
    );
    expect(noChannel.sameAs).toBeUndefined();
  });

  it("buildVideoObjectSchema avec/sans avatar et thumbnail", () => {
    const playlist = {
      creator: { name: "Squeezie", avatar_url: "https://avatar" },
      game: { name: "HK" },
    };
    const video = {
      title: "Episode 1",
      subtitle: "Intro",
      thumbnail_url: "https://thumb",
      duration_seconds: 3600 + 30 * 60 + 15, // 1h30m15s
      youtube_id: "abc",
    };
    const schema = buildVideoObjectSchema(video as never, playlist as never, "https://canonical");
    expect(schema["@type"]).toBe("VideoObject");
    // ISO 8601 PT1H30M15S
    expect(schema.duration).toContain("H");
    expect(schema.publisher.image).toBe("https://avatar");

    // Sans subtitle ni thumbnail ni avatar
    const v2 = { title: "X", subtitle: null, thumbnail_url: null, duration_seconds: 30, youtube_id: "x" };
    const p2 = { creator: { name: "C", avatar_url: null }, game: { name: "G" } };
    const s2 = buildVideoObjectSchema(v2 as never, p2 as never, "https://x");
    expect(s2.publisher.image).toBeUndefined();
  });

  it("buildWebSiteSchema", () => {
    const schema = buildWebSiteSchema();
    expect(schema["@type"]).toBe("WebSite");
    expect(schema.potentialAction).toBeTruthy();
  });

  it("buildBreadcrumbList avec multiple items", () => {
    const schema = buildBreadcrumbList([
      { name: "Accueil", path: "/" },
      { name: "Jeux", path: "/games" },
      { name: "Hollow Knight", path: "/games/hk" },
    ]);
    expect(schema["@type"]).toBe("BreadcrumbList");
    expect(schema.itemListElement).toHaveLength(3);
    expect(schema.itemListElement[0]?.position).toBe(1);
  });
});
