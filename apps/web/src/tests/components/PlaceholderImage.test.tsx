/**
 * Tests PlaceholderImage — affichage du nom du jeu.
 */

import { existsSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coverIndices, PlaceholderImage } from "@/components/PlaceholderImage";

describe("PlaceholderImage", () => {
  it("réserve la taille de la jaquette et laisse le navigateur tenir compte de la grille", () => {
    const { container } = render(<PlaceholderImage slug="game" name="Jeu" illustrationIndex={4} />);
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("width", "284");
    expect(image).toHaveAttribute("height", "426");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image?.sizes).not.toContain("auto");
    expect(image?.sizes).toContain("(max-width: 400px) 168px");
    expect(image?.srcset).toContain("/art/cover-4-96.webp 96w");
    expect(image?.srcset).toContain("/art/cover-4-168.webp 168w");
    expect(image?.srcset).toContain("/art/cover-4-284.webp 284w");
  });

  it("annonce les trois tailles du décor sans démarrer le chargement de la grande image en priorité", () => {
    const { container } = render(
      <PlaceholderImage
        slug="game"
        name="Jeu"
        illustrationIndex={0}
        priority
        aspectRatio="landscape"
        sizes="100vw"
      />,
    );
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("loading", "eager");
    expect(image).toHaveAttribute("fetchpriority", "high");
    expect(image).toHaveAttribute("sizes", "100vw");
    expect(image?.srcset).toBe(
      "/art/vista-720.webp 720w, /art/vista-1280.webp 1280w, /art/vista.jpg 1942w",
    );
  });

  it("ne publie que des variantes disponibles pour toutes les illustrations", () => {
    const { container, rerender } = render(<PlaceholderImage slug="a" name="A" />);
    for (let i = 0; i < 29; i++) {
      rerender(
        <PlaceholderImage
          slug="a"
          name="A"
          aspectRatio={i < 24 ? "portrait" : "landscape"}
          illustrationIndex={i % 24}
        />,
      );
      const image = container.querySelector("img");
      expect(image?.srcset.split(", ")).toHaveLength(3);
      for (const src of image?.srcset.split(", ") ?? []) {
        const url = src.split(" ")[0];
        expect(existsSync(`public${url}`), url).toBe(true);
      }
    }
  });

  it("affiche le nom du jeu", () => {
    render(<PlaceholderImage slug="the-witcher-3" name="The Witcher 3" />);
    expect(screen.getByText("The Witcher 3")).toBeInTheDocument();
  });
});

it("privilégie les décors liés au genre avant de puiser dans les autres illustrations", () => {
  const games = Array.from({ length: 5 }, (_, i) => ({
    slug: `test-${i}`,
    genres: [{ slug: "action" }, { slug: "horror" }],
  }));
  const covers = coverIndices(games);
  expect(new Set(covers)).toEqual(new Set([4, 5, 15, 18, 22]));
  expect(coverIndices(games.slice(0, 3))).toEqual(covers.slice(0, 3));
  expect([14, 6, 17]).toContain(coverIndices([{ slug: "test", genres: [{ slug: "racing" }] }])[0]);
});
