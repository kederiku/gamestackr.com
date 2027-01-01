/**
 * Tests GameImage — variantes (placeholder, priority, srcset, fallback).
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameImage } from "@/components/GameImage";
import { withQueryClientAndRouter } from "../utils";

describe("GameImage — variantes", () => {
  it("rend PlaceholderImage si pas d'asset", () => {
    render(withQueryClientAndRouter(<GameImage slug="x" name="Game X" assets={[]} />));
    // PlaceholderImage rend le nom complet quand variant="name" (default).
    expect(screen.getByText("Game X")).toBeInTheDocument();
  });

  it("rend PlaceholderImage variant 'initial' avec lettre", () => {
    render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Hollow Knight" assets={[]} placeholderVariant="initial" />,
      ),
    );
    expect(screen.getByText("H")).toBeInTheDocument();
  });

  it("priority=true → loading='eager' + fetchpriority='high'", () => {
    const assets = [
      { type: "HERO", image: "https://cdn/hero.jpg", alt_text: "Hero", variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Game" assets={assets as never} preferredType="HERO" priority />,
      ),
    );
    const img = container.querySelector("img");
    expect(img).not.toHaveClass("opacity-0");
    expect(img?.getAttribute("loading")).toBe("eager");
    expect(img?.getAttribute("fetchpriority")).toBe("high");
  });

  it("priority=false → loading='lazy' + fetchpriority='auto'", () => {
    const assets = [
      { type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: null, variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(<GameImage slug="x" name="Game" assets={assets as never} />),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("fetchpriority")).toBe("auto");
  });

  it("rend source AVIF + WebP quand variants présents", () => {
    const assets = [
      {
        type: "LIBRARY",
        image: "https://cdn/lib.jpg",
        alt_text: null,
        variants: {
          avif: { "360": "https://cdn/360.avif", "720": "https://cdn/720.avif" },
          webp: { "360": "https://cdn/360.webp" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<GameImage slug="x" name="Game" assets={assets as never} />),
    );
    const sources = container.querySelectorAll("source");
    expect(sources.length).toBeGreaterThanOrEqual(2);
    const avif = Array.from(sources).find((s) => s.getAttribute("type") === "image/avif");
    expect(avif).toBeTruthy();
    expect(avif?.getAttribute("srcset")).toContain("360w");
  });

  it("fallback sur preferredType + fallbackTypes", () => {
    const assets = [{ type: "ICON", image: "https://cdn/icon.jpg", alt_text: null, variants: {} }];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage
          slug="x"
          name="Game"
          assets={assets as never}
          preferredType="LIBRARY"
          fallbackTypes={["ICON"]}
        />,
      ),
    );
    // Pas de LIBRARY mais ICON existe → utilisé en fallback.
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://cdn/icon.jpg");
  });

  it("alt vide → fallback sur le name", () => {
    const assets = [{ type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: "", variants: {} }];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Hollow Knight" assets={assets as never} />,
      ),
    );
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Hollow Knight");
  });
});

it("essaie les autres formats puis l’illustration si le CDN échoue, et retente une nouvelle URL", () => {
  const view = (image: string) => (
    <GameImage
      slug="ice"
      name="Ice"
      preferredType="HERO"
      fallbackTypes={["BANNER"]}
      aspectRatio="landscape"
      assets={
        [
          { type: "HERO", image },
          { type: "BANNER", image: "/banner.jpg" },
        ] as never
      }
    />
  );
  const { rerender } = render(view("/broken.jpg"));
  fireEvent.error(screen.getByAltText("Ice"));
  expect(screen.getByAltText("Ice")).toHaveAttribute("src", "/banner.jpg");
  fireEvent.error(screen.getByAltText("Ice"));
  expect(screen.getByText("Ice")).toBeInTheDocument();
  rerender(view("/new.jpg"));
  expect(screen.getByAltText("Ice")).toHaveAttribute("src", "/new.jpg");
});

it("varie les illustrations pour les cinq positions du panorama", () => {
  const { container } = render(
    Array.from({ length: 5 }, (_, i) => (
      <GameImage
        key={String.fromCharCode(65 + i)}
        slug="x"
        name="Jeu"
        aspectRatio="landscape"
        illustrationIndex={i}
      />
    )),
  );
  const sources = Array.from(container.querySelectorAll("img"), (img) => img.src);
  expect(new Set(sources).size).toBe(5);
});
