/**
 * Tests lib/imageVariants — buildVariantSrcset + DEFAULT_SIZES aspect ratios.
 */

import { describe, expect, it } from "vitest";
import { buildVariantSrcset, DEFAULT_SIZES } from "@/lib/imageVariants";

describe("lib/imageVariants", () => {
  it("buildVariantSrcset — construit le srcset depuis les variants", () => {
    const asset = {
      variants: {
        avif: {
          "360": "https://cdn/avif360.avif",
          "720": "https://cdn/avif720.avif",
        },
      },
    };
    const srcset = buildVariantSrcset(asset, "avif");
    expect(srcset).toContain("360w");
    expect(srcset).toContain("720w");
  });

  it("buildVariantSrcset — trie les largeurs numériquement (pas lexicographiquement)", () => {
    const asset = {
      variants: {
        avif: {
          // Ordre d'insertion volontairement non trié pour vérifier le tri.
          "1080": "https://cdn/avif1080.avif",
          "360": "https://cdn/avif360.avif",
          "720": "https://cdn/avif720.avif",
        },
      },
    };
    const srcset = buildVariantSrcset(asset, "avif");
    // 360w < 720w < 1080w : un tri lexico aurait placé "1080w" en premier.
    expect(srcset).toBe(
      "https://cdn/avif360.avif 360w, https://cdn/avif720.avif 720w, https://cdn/avif1080.avif 1080w",
    );
  });

  it("buildVariantSrcset — undefined si format absent", () => {
    expect(buildVariantSrcset({} as never, "avif")).toBeUndefined();
    expect(buildVariantSrcset({ variants: {} }, "avif")).toBeUndefined();
  });

  it("DEFAULT_SIZES — expose les 3 aspect ratios", () => {
    expect(DEFAULT_SIZES.portrait).toBeTruthy();
    expect(DEFAULT_SIZES.landscape).toBeTruthy();
    expect(DEFAULT_SIZES.square).toBeTruthy();
  });
});
