/**
 * Tests GameImage — variantes (placeholder, priority, srcset, fallback).
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { Profiler, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GameImage } from "@/components/GameImage";
import { withQueryClientAndRouter } from "../utils";

const iceCover = {
  id: 1,
  type: "LIBRARY" as const,
  image: "/ice.jpg",
  variants: { avif: { 360: "/ice.avif" } },
};

function hydrateCompleted(view: ReactElement, naturalWidth: number) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(view);
  Object.defineProperties(screen.getByAltText("Ice"), {
    complete: { value: true },
    naturalWidth: { value: naturalWidth },
  });
  return render(view, { container, hydrate: true });
}

describe("GameImage — variantes", () => {
  it("donne la largeur du petit emplacement à la jaquette différée et à son illustration", () => {
    const { container, rerender } = render(
      <GameImage slug="ice" name="Ice" sizes="56px" assets={[iceCover]} />,
    );
    expect(container.querySelector("source")).toHaveAttribute("sizes", "auto, 56px");
    rerender(<GameImage slug="ice" name="Ice" sizes="56px" />);
    expect(container.querySelector("img")).toHaveAttribute("sizes", "auto, 56px");
  });

  it("essaie l’original une fois si la variante choisie est indisponible", () => {
    const { container } = render(<GameImage slug="ice" name="Ice" assets={[iceCover]} />);
    const poster = screen.getByAltText("Ice");
    Object.defineProperty(poster, "currentSrc", { value: new URL("/ice.avif", document.URL).href });
    fireEvent.error(poster);
    expect(screen.getByAltText("Ice")).toHaveAttribute("src", "/ice.jpg");
    expect(container.querySelector("source")).toBeNull();
    fireEvent.error(screen.getByAltText("Ice"));
    expect(screen.getByText("Ice")).toBeInTheDocument();
  });

  it("ne redemande pas l’original si le navigateur l’avait déjà sélectionné", () => {
    render(<GameImage slug="ice" name="Ice" assets={[iceCover]} />);
    const poster = screen.getByAltText("Ice");
    Object.defineProperty(poster, "currentSrc", { value: new URL("/ice.jpg", document.URL).href });
    fireEvent.error(poster);
    expect(screen.getByText("Ice")).toBeInTheDocument();
  });

  it("affiche l’illustration si le chargement a échoué avant l’hydratation", () => {
    hydrateCompleted(
      <GameImage slug="ice" name="Ice" assets={[{ ...iceCover, variants: {} }]} />,
      0,
    );
    expect(screen.queryByAltText("Ice")).not.toBeInTheDocument();
    expect(screen.getByText("Ice")).toBeInTheDocument();
  });

  it("retire l’aperçu quand la jaquette est déjà en cache à l’hydratation", () => {
    const cover = { ...iceCover, blurhash: "L6Pj0^jE.AyE_3t7t7R**0o#DgR4" };
    const { container } = hydrateCompleted(
      <GameImage slug="ice" name="Ice" assets={[cover]} />,
      360,
    );
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.getByAltText("Ice")).toHaveAttribute("src", "/ice.jpg");
  });

  it("ne rend pas à nouveau les images sans aperçu à la fin du chargement", () => {
    const onRender = vi.fn();
    const assets = Array.from({ length: 48 }, (_, id) => ({
      ...iceCover,
      id,
      image: `/cover-${id}.jpg`,
    }));
    const { container } = render(
      <Profiler id="covers" onRender={onRender}>
        {assets.map((asset) => (
          <GameImage
            key={asset.id}
            slug={`game-${asset.id}`}
            name={`Game ${asset.id}`}
            assets={[asset]}
          />
        ))}
      </Profiler>,
    );
    const covers = container.querySelectorAll("img");
    expect(covers).toHaveLength(48);
    onRender.mockClear();
    for (const cover of covers) fireEvent.load(cover);
    expect(onRender).toHaveBeenCalledTimes(0);
  });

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
