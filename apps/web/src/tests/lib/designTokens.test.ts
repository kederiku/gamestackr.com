import { describe, expect, it } from "vitest";
import { easeOut, motionDuration } from "@/lib/motion";
import theme from "../../styles/globals.css?raw";

function luminance(token: string) {
  const match = theme.match(new RegExp(`--color-${token}:\\s*#([0-9a-f]{6});`, "i"));
  if (!match?.[1]) throw new Error(`Couleur opaque manquante : ${token}`);
  const hex = match[1];
  return relativeLuminance(
    [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255),
  );
}

function relativeLuminance(channels: number[]) {
  const coefficients = [0.2126, 0.7152, 0.0722];
  return channels.reduce((sum, c, i) => {
    const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return sum + linear * (coefficients[i] ?? 0);
  }, 0);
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
    for (const token of [
      "text",
      "text-muted",
      "text-dim",
      "accent",
      "status-error",
      "status-success",
      "status-warning",
    ]) {
      expect(contrast(token, surface), token).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each([
    "bg",
    "bg-elevated",
    "bg-card",
    "bg-chip",
    "bg-chip-active",
  ])("distingue les bordures des champs et le focus sur %s", (surface) => {
    expect(contrast("text-faint", surface)).toBeGreaterThanOrEqual(3);
    expect(contrast("accent", surface)).toBeGreaterThanOrEqual(3);
  });

  it("garde les légendes du panorama lisibles devant une illustration blanche", () => {
    const scrim = theme.match(/--color-spotlight-scrim:\s*rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/);
    if (!scrim) throw new Error("Voile du panorama absent");
    const opacity = Number(scrim[4]) / 100;
    const channels = scrim
      .slice(1, 4)
      .map((value) => (Number(value) * opacity + 255 * (1 - opacity)) / 255);
    const background = relativeLuminance(channels);
    expect((luminance("text-muted") + 0.05) / (background + 0.05)).toBeGreaterThanOrEqual(4.5);
    expect(theme.match(/var\(--color-spotlight-scrim\)/g)).toHaveLength(2);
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
