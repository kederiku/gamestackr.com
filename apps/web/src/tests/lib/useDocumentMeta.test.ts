/**
 * Tests useDocumentMeta — injection des balises <head> SEO/OG/Twitter.
 * Couvre : image OG par défaut + dimensions, image route-spécifique (dims
 * retirées), alt, canonical, et restauration des defaults au démontage.
 */

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const DEFAULT_OG = "https://gamestackr.com/og-default.png";

const prop = (name: string) =>
  document.head.querySelector<HTMLMetaElement>(`meta[property="${name}"]`)?.content;
const named = (name: string) =>
  document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;
const canonical = () => document.head.querySelector<HTMLLinkElement>(`link[rel="canonical"]`)?.href;

describe("useDocumentMeta", () => {
  it("sans ogImage : image OG par défaut + dimensions 1200×630 + twitter large", () => {
    renderHook(() =>
      useDocumentMeta({ title: "Accueil", description: "desc", canonicalUrl: "https://x/y" }),
    );
    expect(document.title).toBe("Accueil — Gamestackr");
    expect(prop("og:image")).toBe(DEFAULT_OG);
    expect(prop("og:image:width")).toBe("1200");
    expect(prop("og:image:height")).toBe("630");
    expect(prop("og:image:alt")).toContain("Gamestackr");
    expect(named("twitter:card")).toBe("summary_large_image");
    expect(named("twitter:image")).toBe(DEFAULT_OG);
  });

  it("avec ogImage : image route + dimensions RETIRÉES + alt = titre", () => {
    renderHook(() =>
      useDocumentMeta({
        title: "Cyberpunk 2077",
        description: "RPG",
        ogImage: "https://cdn/hero.jpg",
        ogType: "article",
      }),
    );
    expect(prop("og:image")).toBe("https://cdn/hero.jpg");
    // Ratio du hero inconnu → on n'annonce pas de fausses dimensions.
    expect(prop("og:image:width")).toBeUndefined();
    expect(prop("og:image:height")).toBeUndefined();
    expect(prop("og:image:alt")).toBe("Cyberpunk 2077 — Gamestackr");
    expect(prop("og:type")).toBe("article");
    expect(named("twitter:image")).toBe("https://cdn/hero.jpg");
  });

  it("ogImageAlt explicite l'emporte sur le titre", () => {
    renderHook(() =>
      useDocumentMeta({ title: "X", ogImage: "https://cdn/x.jpg", ogImageAlt: "Alt custom" }),
    );
    expect(prop("og:image:alt")).toBe("Alt custom");
    expect(named("twitter:image:alt")).toBe("Alt custom");
  });

  it("canonical : strip des params de tracking", () => {
    renderHook(() =>
      useDocumentMeta({
        title: "T",
        canonicalUrl: "https://gamestackr.com/browse",
      }),
    );
    expect(canonical()).toBe("https://gamestackr.com/browse");
    expect(prop("og:url")).toBe("https://gamestackr.com/browse");
  });

  it("au démontage : restaure l'image OG par défaut (ne la retire pas)", () => {
    const { unmount } = renderHook(() =>
      useDocumentMeta({ title: "Fiche", ogImage: "https://cdn/hero.jpg" }),
    );
    expect(prop("og:image")).toBe("https://cdn/hero.jpg");
    unmount();
    // Restauration au défaut + dimensions re-déclarées + canonical retirée.
    expect(prop("og:image")).toBe(DEFAULT_OG);
    expect(prop("og:image:width")).toBe("1200");
    expect(canonical()).toBeUndefined();
    expect(document.title).toBe("Gamestackr");
  });
});
