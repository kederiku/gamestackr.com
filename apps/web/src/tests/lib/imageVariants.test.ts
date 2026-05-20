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
