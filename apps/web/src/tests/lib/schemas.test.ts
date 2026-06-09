/**
 * Tests schemas — builders JSON-LD (VideoGame, Organization, Person,
 * VideoObject, WebSite, BreadcrumbList, FAQPage).
 */

import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbList,
  buildFAQPageSchema,
  buildOrganizationSchema,
  buildOrganizationSiteSchema,
  buildPersonSchema,
  buildVideoGameSchema,
  buildVideoObjectSchema,
  buildWebSiteSchema,
} from "@/lib/schemas";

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
      external_links: [
        { kind: "WIKIPEDIA", url: "https://wiki/hk" },
        { kind: "IGDB", url: "https://igdb/hk" },
        { kind: "TWITTER", url: "https://x/hk" },
      ],
    };
    const schema = buildVideoGameSchema(game as never, "https://example.com/games/hk");
    expect(schema["@type"]).toBe("VideoGame");
    expect(schema.name).toBe("Hollow Knight");
    expect(schema.author).toHaveLength(1);
    expect(schema.publisher).toHaveLength(1);
    expect(schema.datePublished).toBe("2017-02-24");
    expect(schema.contentRating).toBe("PEGI 12");
    expect(schema.gamePlatform).toHaveLength(2);
    // sameAs : sources d'autorité (Wikipedia, IGDB) ; TWITTER filtré.
    expect(schema.sameAs).toEqual(["https://wiki/hk", "https://igdb/hk"]);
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
      created_at: "2024-06-15T10:00:00Z",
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
    // uploadDate = playlist.created_at (proxy de fraîcheur).
    expect(schema.uploadDate).toBe("2024-06-15T10:00:00Z");

    // Sans subtitle ni thumbnail ni avatar ni created_at
    const v2 = {
      title: "X",
      subtitle: null,
      thumbnail_url: null,
      duration_seconds: 30,
      youtube_id: "x",
    };
    const p2 = { creator: { name: "C", avatar_url: null }, game: { name: "G" } };
    const s2 = buildVideoObjectSchema(v2 as never, p2 as never, "https://x");
    expect(s2.publisher.image).toBeUndefined();
    // Pas de created_at → pas de clé uploadDate (plutôt qu'une date vide).
    expect(s2.uploadDate).toBeUndefined();
  });

  it("buildWebSiteSchema — WebSite sans SearchAction déprécié", () => {
    const schema = buildWebSiteSchema();
    expect(schema["@type"]).toBe("WebSite");
    expect(schema.name).toBe("Gamestackr");
    expect(schema.inLanguage).toBe("fr-FR");
    // SearchAction (Sitelinks Search Box) déprécié par Google le 21/11/2024 :
    // ne doit plus être émis.
    expect((schema as Record<string, unknown>).potentialAction).toBeUndefined();
  });

  it("buildOrganizationSiteSchema — entité éditrice du site", () => {
    const schema = buildOrganizationSiteSchema();
    expect(schema["@type"]).toBe("Organization");
    expect(schema.name).toBe("Gamestackr");
    expect(schema.url).toContain("gamestackr.com");
    expect(schema.logo).toContain("favicon.svg");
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

  // -------------------------------------------------------------------
  // buildVideoGameSchema — filtre sameAs
  // -------------------------------------------------------------------

  it("buildVideoGameSchema sameAs — WIKIPEDIA/IGDB/OFFICIAL conservés, MOBYGAMES/GIANTBOMB/STEAM exclus", () => {
    // MOBYGAMES et GIANTBOMB n'existent pas dans GameExternalLinkKindEnum
    // (ils sont dans CompanyExternalLinkKindEnum uniquement). Les inclure
    // serait du code mort ; le filtre doit les écarter silencieusement.
    const game = {
      name: "Elden Ring",
      description: null,
      assets: [],
      genres: [],
      companies: [],
      releases: [],
      first_release_year: 2022,
      age_ratings: [],
      external_links: [
        { kind: "WIKIPEDIA", url: "https://en.wikipedia.org/wiki/Elden_Ring" },
        { kind: "IGDB", url: "https://www.igdb.com/games/elden-ring" },
        { kind: "OFFICIAL", url: "https://eldenring.com" },
        { kind: "STEAM", url: "https://store.steampowered.com/app/1245620" },
        { kind: "OTHER", url: "https://other.example" },
        // Ces deux ne sont pas des kinds valides côté jeux — simulés tels quels
        // pour vérifier que le filtre ne les laisse pas passer.
        { kind: "MOBYGAMES", url: "https://www.mobygames.com/game/elden-ring" },
        { kind: "GIANTBOMB", url: "https://www.giantbomb.com/elden-ring" },
      ],
    };

    const schema = buildVideoGameSchema(game as never, "https://gamestackr.com/games/elden-ring");

    // Seuls les 3 kinds d'autorité doivent apparaître dans sameAs.
    expect(schema.sameAs).toEqual([
      "https://en.wikipedia.org/wiki/Elden_Ring",
      "https://www.igdb.com/games/elden-ring",
      "https://eldenring.com",
    ]);
    // STEAM, OTHER, MOBYGAMES, GIANTBOMB exclus.
    const sameAsStr = JSON.stringify(schema.sameAs ?? []);
    expect(sameAsStr).not.toContain("steampowered");
    expect(sameAsStr).not.toContain("other.example");
    expect(sameAsStr).not.toContain("mobygames");
    expect(sameAsStr).not.toContain("giantbomb");
  });

  it("buildVideoGameSchema sameAs absent si aucun lien d'autorité", () => {
    const game = {
      name: "Indie Game",
      description: null,
      assets: [],
      genres: [],
      companies: [],
      releases: [],
      first_release_year: null,
      age_ratings: [],
      external_links: [
        { kind: "STEAM", url: "https://store.steampowered.com/app/9999" },
        { kind: "GOG", url: "https://gog.com/game/indie" },
      ],
    };

    const schema = buildVideoGameSchema(game as never, "https://gamestackr.com/games/indie");
    // Aucun WIKIPEDIA/IGDB/OFFICIAL → sameAs doit être absent (pas []).
    expect(schema.sameAs).toBeUndefined();
  });

  // -------------------------------------------------------------------
  // buildFAQPageSchema
  // -------------------------------------------------------------------

  it("buildFAQPageSchema — émet FAQPage avec mainEntity Question/Answer", () => {
    const items = [
      { question: "Qu'est-ce que Gamestackr ?", answer: "Un catalogue de jeux vidéo." },
      { question: "Comment trouver une playlist ?", answer: "Via la fiche jeu ou le créateur." },
    ];
    const schema = buildFAQPageSchema(items);

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(2);

    const first = schema.mainEntity[0];
    expect(first?.["@type"]).toBe("Question");
    expect(first?.name).toBe("Qu'est-ce que Gamestackr ?");
    expect(first?.acceptedAnswer["@type"]).toBe("Answer");
    expect(first?.acceptedAnswer.text).toBe("Un catalogue de jeux vidéo.");
  });

  it("buildFAQPageSchema — liste vide produit mainEntity vide (pas d'erreur)", () => {
    const schema = buildFAQPageSchema([]);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(0);
  });
});
