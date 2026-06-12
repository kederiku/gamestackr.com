/**
 * Tests DiscoverRow (browse mobile) — chips « Découvrir » vers les 6 index
 * taxonomies (équivalent mobile du Footer web, finding 73 : sans cette row,
 * le seul chemin vers ces écrans est un deep link).
 *
 * Le mock expo-router global (jest.setup.ts) fournit mockRouter.push.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { DiscoverRow } from "@/components/browse/DiscoverRow";
import { mockRouter } from "./test-utils";

// Chip consomme LinearGradient au niveau module (variante active).
jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

const EXPECTED_LINKS: Array<[string, string]> = [
  ["Genres", "/genres"],
  ["Plateformes", "/platforms"],
  ["Studios", "/studios"],
  ["Franchises", "/franchises"],
  ["Tags", "/tags"],
  ["Classifications", "/age-ratings"],
];

describe("DiscoverRow", () => {
  it("rend les 6 chips d'index taxonomies", () => {
    render(<DiscoverRow />);
    expect(screen.getByText("Découvrir")).toBeTruthy();
    for (const [label] of EXPECTED_LINKS) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it.each(EXPECTED_LINKS)("press « %s » → push %s", (label, path) => {
    render(<DiscoverRow />);
    fireEvent.press(screen.getByText(label));
    expect(mockRouter.push).toHaveBeenCalledWith(path);
  });
});
