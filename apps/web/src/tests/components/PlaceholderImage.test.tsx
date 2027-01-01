/**
 * Tests PlaceholderImage — affichage du nom du jeu.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coverIndices, PlaceholderImage } from "@/components/PlaceholderImage";

describe("PlaceholderImage", () => {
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
