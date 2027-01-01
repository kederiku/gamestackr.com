import { describe, expect, it } from "vitest";
import { easeOut, motionDuration } from "@/lib/motion";
import theme from "../../styles/globals.css?raw";

function luminance(token: string) {
  const match = theme.match(new RegExp(`--color-${token}:\\s*#([0-9a-f]{6});`, "i"));
  if (!match?.[1]) throw new Error(`Couleur opaque manquante : ${token}`);
  const hex = match[1];
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

function contrast(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("Lisibilité des couleurs de l'interface", () => {
  it.each([
    "bg",
    "bg-card",
    "bg-elevated",
    "bg-chip",
    "bg-chip-active",
  ])("conserve un contraste de texte AA sur %s", (surface) => {
    for (const token of ["text", "text-muted", "text-dim", "accent"]) {
      expect(contrast(token, surface), token).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(["accent", "accent-hover"])("garde les actions lisibles sur %s", (surface) => {
    expect(contrast("on-accent", surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    "danger-solid",
    "danger-hover",
  ])("garde les confirmations destructives lisibles sur %s", (surface) => {
    expect(contrast("text", surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Cohérence du mouvement entre CSS et Framer Motion", () => {
  it.each(Object.entries(motionDuration))("partage la durée %s", (name, seconds) => {
    const css = theme.match(new RegExp(`--duration-${name}:\\s*([0-9.]+)ms;`));
    expect(Number(css?.[1])).toBeCloseTo(seconds * 1000);
  });

  it("partage la courbe de décélération", () => {
    const curve = theme.match(/--ease-out:\s*cubic-bezier\(([^)]+)\)/);
    expect(curve?.[1]?.split(",").map(Number)).toEqual(easeOut);
  });
});
