/**
 * Tests des composants riches des index/hubs taxonomies (src/components/
 * taxonomy/) — rows à métadonnées des index studios/franchises, stats banner
 * du hub studio et pill de lien externe (Site officiel).
 */

import type { Company, Franchise } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { ExternalLinkPill } from "@/components/taxonomy/ExternalLinkPill";
import { FranchiseIndexRow } from "@/components/taxonomy/FranchiseIndexRow";
import { StudioIndexRow } from "@/components/taxonomy/StudioIndexRow";
import { StudioStatBanner } from "@/components/taxonomy/StudioStatBanner";

type CompanyDetail = components["schemas"]["CompanyDetail"];

// useColors : clé `text` consommée par ExternalLinkPill (icône + label).
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ text: "#fff", textMuted: "#666", textDim: "#444" }),
}));

// expo-linear-gradient : requis par InitialBadge (badge initiale des
// franchises). Mock View passthrough, pattern partagé avec les autres suites.
jest.mock("expo-linear-gradient", () => {
  const { View } = require("react-native");
  return { LinearGradient: View };
});

const studio = (over: Partial<Company> = {}): Company =>
  ({
    id: 1,
    name: "Atlus",
    slug: "atlus",
    logo_url: null,
    country: null,
    founded_year: null,
    games_count: 0,
    ...over,
  }) as Company;

const franchise = (over: Partial<Franchise> = {}): Franchise =>
  ({
    id: 1,
    name: "Zelda",
    slug: "zelda",
    games_count: 0,
    first_release_year: null,
    last_release_year: null,
    ...over,
  }) as Franchise;

describe("StudioIndexRow", () => {
  it("meta-line complète : pays · année de création · nb de jeux", () => {
    render(
      <StudioIndexRow
        studio={studio({
          country: { code: "JP", name: "Japon", slug: "japon", flag_url: null },
          founded_year: 1986,
          games_count: 12,
        })}
      />,
    );
    expect(screen.getByText("Atlus")).toBeTruthy();
    expect(screen.getByText("Japon · 1986 · 12 jeux")).toBeTruthy();
  });

  it("skip gracieux : sans métadonnées, pas de meta-line ; initiale en fallback logo", () => {
    render(<StudioIndexRow studio={studio()} />);
    expect(screen.getByText("Atlus")).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
    // Pas de logo_url → initiale du nom dans le carré 40×40.
    expect(screen.getByText("A")).toBeTruthy();
  });

  it("singulier : '1 jeu'", () => {
    render(<StudioIndexRow studio={studio({ games_count: 1 })} />);
    expect(screen.getByText("1 jeu")).toBeTruthy();
  });
});

describe("FranchiseIndexRow", () => {
  it("meta-line : year range + compteur de jeux + badge initiale", () => {
    render(
      <FranchiseIndexRow
        franchise={franchise({
          first_release_year: 1987,
          last_release_year: 2024,
          games_count: 5,
        })}
      />,
    );
    expect(screen.getByText("Zelda")).toBeTruthy();
    expect(screen.getByText("1987 → 2024 · 5 jeux")).toBeTruthy();
    // InitialBadge : initiale décorative (aria-hidden) → query élargie.
    expect(screen.getByText("Z", { includeHiddenElements: true })).toBeTruthy();
  });

  it("skip gracieux : ni années ni jeux → nom seul", () => {
    render(<FranchiseIndexRow franchise={franchise()} />);
    expect(screen.getByText("Zelda")).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
  });
});

describe("StudioStatBanner", () => {
  const company = (
    over: Partial<Pick<CompanyDetail, "games_count" | "developed_count" | "published_count">> = {},
  ) => ({ games_count: 0, developed_count: 0, published_count: 0, ...over });

  it("affiche les compteurs non nuls avec leurs labels", () => {
    render(<StudioStatBanner company={company({ games_count: 21, developed_count: 18 })} />);
    expect(screen.getByText("21")).toBeTruthy();
    expect(screen.getByText("Jeux")).toBeTruthy();
    expect(screen.getByText("18")).toBeTruthy();
    expect(screen.getByText("Développés")).toBeTruthy();
    // published_count = 0 → silencieux.
    expect(screen.queryByText("Édités")).toBeNull();
  });

  it("toutes les stats à 0 → rien n'est rendu", () => {
    render(<StudioStatBanner company={company()} />);
    expect(screen.queryByText("Jeux")).toBeNull();
  });
});

describe("ExternalLinkPill", () => {
  it("ouvre l'URL dans le navigateur système au tap", () => {
    const openURLSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    render(<ExternalLinkPill label="Site officiel" url="https://atlus.com" />);

    fireEvent.press(screen.getByText("Site officiel"));
    expect(openURLSpy).toHaveBeenCalledWith("https://atlus.com");
    openURLSpy.mockRestore();
  });
});
