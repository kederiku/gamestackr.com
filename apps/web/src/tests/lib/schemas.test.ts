/**
 * Tests schemas — builders JSON-LD (VideoGame, Organization, Person,
 * VideoObject, WebSite, BreadcrumbList).
 */

import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbList,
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
});
