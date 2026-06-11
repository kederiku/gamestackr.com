/**
 * Tests du helper pur pickAssetSource
 * (apps/mobile/src/lib/imageVariants.ts).
 *
 * Couvre :
 *   (1) Variantes webp vides ou absentes → fallback asset.image.
 *   (2) Densité explicite : targetWidth × density = px cible → plus petite
 *       variante ≥ px cible choisie.
 *   (3) Aucune variante assez grande → la plus grande disponible.
 *   (4) Clés non numériques dans variants ignorées.
 *   (5) Tri numérique correct (pas lexicographique).
 *   (6) density par défaut = PixelRatio.get() (valeur retournée par le mock RN).
 *
 * PixelRatio est fourni par react-native (natif), jest-expo le mock avec une
 * valeur 1. On contrôle density explicitement pour la plupart des tests.
 */

import { pickAssetSource } from "@/lib/imageVariants";

/** Construit un asset minimal avec des variantes webp. */
function makeAsset(widths: Record<string, string>, fallback = "https://example.com/original.jpg") {
  return {
    image: fallback,
    variants: { webp: widths },
  };
}

describe("pickAssetSource", () => {
  // ─── (1) Variants webp vides ou absents ─────────────────────────────────

  it("variants webp absent → retourne asset.image", () => {
    // biome-ignore lint/suspicious/noExplicitAny: test de chemin défensif (variants=undefined)
    const asset = { image: "https://example.com/img.jpg", variants: undefined } as any;
    expect(pickAssetSource(asset, 300, 1)).toBe("https://example.com/img.jpg");
  });

  it("variants webp vide ({}) → retourne asset.image", () => {
    const asset = makeAsset({});
    expect(pickAssetSource(asset, 300, 1)).toBe("https://example.com/original.jpg");
  });

  it("variants sans clé webp (seulement avif) → retourne asset.image", () => {
    const asset = {
      image: "https://example.com/img.jpg",
      variants: { avif: { "320": "https://cdn.example.com/320.avif" } },
    };
    // biome-ignore lint/suspicious/noExplicitAny: test avec shape partielle
    expect(pickAssetSource(asset as any, 300, 1)).toBe("https://example.com/img.jpg");
  });

  // ─── (2) Densité explicite ────────────────────────────────────────────────

  it("targetWidth 140 × density 2 = 280px → plus petite variante ≥ 280", () => {
    const asset = makeAsset({
      "160": "https://cdn.example.com/160.webp",
      "320": "https://cdn.example.com/320.webp",
      "640": "https://cdn.example.com/640.webp",
    });
    expect(pickAssetSource(asset, 140, 2)).toBe("https://cdn.example.com/320.webp");
  });

  it("targetWidth 100 × density 1 = 100px → choisit la variante 160", () => {
    const asset = makeAsset({
      "160": "https://cdn.example.com/160.webp",
      "320": "https://cdn.example.com/320.webp",
    });
    expect(pickAssetSource(asset, 100, 1)).toBe("https://cdn.example.com/160.webp");
  });

  it("targetWidth correspond exactement à une variante → cette variante choisie", () => {
    const asset = makeAsset({
      "320": "https://cdn.example.com/320.webp",
      "640": "https://cdn.example.com/640.webp",
    });
    expect(pickAssetSource(asset, 320, 1)).toBe("https://cdn.example.com/320.webp");
  });

  // ─── (3) Aucune variante assez grande ────────────────────────────────────

  it("px cible > toutes les variantes → retourne la plus grande", () => {
    const asset = makeAsset({
      "160": "https://cdn.example.com/160.webp",
      "320": "https://cdn.example.com/320.webp",
    });
    // 1000 × 1 = 1000px : aucune variante ≥ 1000 → 320 (la plus grande)
    expect(pickAssetSource(asset, 1000, 1)).toBe("https://cdn.example.com/320.webp");
  });

  // ─── (4) Clés non numériques ignorées ────────────────────────────────────

  it("clés non numériques dans variants sont ignorées", () => {
    const asset = makeAsset({
      "320": "https://cdn.example.com/320.webp",
      original: "https://cdn.example.com/original-webp.webp",
      "": "https://cdn.example.com/empty.webp",
    });
    // density 1, targetWidth 400 → px cible 400. Seule la clé "320" est valide
    // (original → NaN, "" → NaN) → aucune variante ≥ 400 → la plus grande valide : 320.
    expect(pickAssetSource(asset, 400, 1)).toBe("https://cdn.example.com/320.webp");
  });

  // ─── (5) Tri numérique correct ────────────────────────────────────────────

  it("tri numérique correct (pas lexicographique) : 320 < 640 < 1080", () => {
    // L'ordre des clés dans l'objet est ['1080', '320', '640'] — si tri
    // lexicographique → '1080' < '320' < '640' → bug. Avec tri numérique,
    // l'ordre est 320 < 640 < 1080. Pour targetWidth=350 (350px), on
    // attend la variante 640 (première ≥ 350).
    const asset = makeAsset({
      "1080": "https://cdn.example.com/1080.webp",
      "320": "https://cdn.example.com/320.webp",
      "640": "https://cdn.example.com/640.webp",
    });
    expect(pickAssetSource(asset, 350, 1)).toBe("https://cdn.example.com/640.webp");
  });

  it("tri numérique : pour px cible 100, la plus petite variante est 320 (pas 1080)", () => {
    const asset = makeAsset({
      "1080": "https://cdn.example.com/1080.webp",
      "320": "https://cdn.example.com/320.webp",
      "640": "https://cdn.example.com/640.webp",
    });
    expect(pickAssetSource(asset, 100, 1)).toBe("https://cdn.example.com/320.webp");
  });

  // ─── (6) density par défaut = PixelRatio.get() ────────────────────────────

  it("density par défaut (PixelRatio.get()) est utilisée quand non fournie", () => {
    // jest-expo mock PixelRatio.get() → 2 (valeur par défaut jest-expo / jest-rn).
    // targetWidth 100, density implicite → px cible = 100 × PixelRatio.get().
    // Avec PixelRatio.get() === 2 → px cible = 200 → variante ≥ 200 = 320.
    // Avec PixelRatio.get() === 1 → px cible = 100 → variante ≥ 100 = 160.
    // On teste le comportement réel sans override de density.
    const { PixelRatio } = require("react-native");
    const ratio = PixelRatio.get() as number;
    const expectedPx = 100 * ratio;

    const asset = makeAsset({
      "160": "https://cdn.example.com/160.webp",
      "320": "https://cdn.example.com/320.webp",
      "640": "https://cdn.example.com/640.webp",
    });

    const result = pickAssetSource(asset, 100);
    // La variante choisie doit être la plus petite ≥ expectedPx.
    const widths = [160, 320, 640];
    const expectedWidth = widths.find((w) => w >= expectedPx) ?? widths[widths.length - 1];
    expect(result).toBe(`https://cdn.example.com/${expectedWidth}.webp`);
  });
});
