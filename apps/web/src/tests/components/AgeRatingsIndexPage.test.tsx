/**
 * Tests AgeRatingsIndexPage — groupage par organisme, tri intra-bucket,
 * header compteurs, états loading/error/vide, rendu RatingCard.
 *
 * WHY : composant à props directes, pas besoin de MSW. Les logiques de
 *   groupage et de tri sont non triviales (numérique vs alpha) et méritent
 *   d'être verrouillées : un changement de sort casserait l'ordre PEGI.
 */

import type { AgeRating } from "@gamestackr/api-client";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgeRatingsIndexPage } from "@/components/AgeRatingsIndexPage";
import { withQueryClientAndRouter } from "../utils";

// ---------------------------------------------------------------------------
// Helpers de fixture
// ---------------------------------------------------------------------------

function makeRating(
  id: number,
  orgCode: string,
  code: string,
  label: string,
  slug = `${orgCode.toLowerCase()}-${code}`,
  image: string | null = null,
): AgeRating {
  return {
    id,
    code,
    label,
    slug,
    image,
    organization: { id: 1, code: orgCode, name: orgCode },
  };
}

// Ratings PEGI (codes numériques : doivent être triés numériquement)
const PEGI_3 = makeRating(1, "PEGI", "3", "PEGI 3");
const PEGI_7 = makeRating(2, "PEGI", "7", "PEGI 7");
const PEGI_12 = makeRating(3, "PEGI", "12", "PEGI 12");
const PEGI_16 = makeRating(4, "PEGI", "16", "PEGI 16");
const PEGI_18 = makeRating(5, "PEGI", "18", "PEGI 18");

// Ratings ESRB (codes alpha : triés par localeCompare)
const ESRB_E = makeRating(6, "ESRB", "E", "Everyone");
const ESRB_E10 = makeRating(7, "ESRB", "E10+", "Everyone 10+");
const ESRB_T = makeRating(8, "ESRB", "T", "Teen");
const ESRB_M = makeRating(9, "ESRB", "M", "Mature");

// Rating avec image officielle
const PEGI_18_WITH_IMAGE = makeRating(
  10,
  "PEGI",
  "18",
  "PEGI 18",
  "pegi-18",
  "https://example.com/pegi18.png",
);

// Rating USK (pour tester le tri alpha des organismes : ESRB < PEGI < USK)
const USK_18 = makeRating(11, "USK", "18", "USK 18");

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("AgeRatingsIndexPage — états de chargement", () => {
  it("isLoading → spinner de chargement", () => {
    render(
      withQueryClientAndRouter(<AgeRatingsIndexPage items={undefined} isLoading isError={false} />),
    );
    expect(screen.getByRole("status", { name: /chargement/i })).toBeInTheDocument();
  });

  it("isError → EmptyState erreur de chargement", () => {
    render(
      withQueryClientAndRouter(<AgeRatingsIndexPage items={undefined} isLoading={false} isError />),
    );
    expect(screen.getByText("Erreur de chargement")).toBeInTheDocument();
  });

  it("items vide → EmptyState 'Aucune classification'", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("Aucune classification")).toBeInTheDocument();
  });
});

describe("AgeRatingsIndexPage — header compteurs", () => {
  it("singulier : 1 classification · 1 organisme", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText(/1 classification/)).toBeInTheDocument();
    expect(screen.getByText(/1 organisme/)).toBeInTheDocument();
  });

  it("pluriel : N classifications · M organismes", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3, PEGI_7, ESRB_E]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText(/3 classifications/)).toBeInTheDocument();
    expect(screen.getByText(/2 organismes/)).toBeInTheDocument();
  });
});

describe("AgeRatingsIndexPage — groupage par organisme (tri alpha)", () => {
  it("organismes triés alphabétiquement (ESRB < PEGI < USK)", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3, USK_18, ESRB_E]} isLoading={false} isError={false} />,
      ),
    );
    // Récupère les titres de sections dans l'ordre du DOM
    const headings = screen
      .getAllByRole("heading")
      .filter((h) => ["ESRB", "PEGI", "USK"].includes(h.textContent ?? ""));
    expect(headings.map((h) => h.textContent)).toEqual(["ESRB", "PEGI", "USK"]);
  });

  it("chaque section porte un aria-labelledby qui identifie l'organisme", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3, ESRB_E]} isLoading={false} isError={false} />,
      ),
    );
    // GroupedIndexSection expose un <section aria-labelledby="...">
    const sections = document.querySelectorAll("section[aria-labelledby]");
    expect(sections.length).toBe(2);
  });
});

describe("AgeRatingsIndexPage — tri intra-organisme (numérique)", () => {
  /**
   * IndexLinkCard rend un <a> avec title (p.font-medium) + subtitle (p.text-xs).
   * Le textContent du lien est donc "PEGI 3" + "3" = "PEGI 33".
   * On lit le titre via le premier <p> à l'intérieur du lien pour obtenir
   * un label non ambigu.
   */
  function cardTitlesInOrder(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll("ul li a p.font-medium")).map(
      (el) => el.textContent?.trim() ?? "",
    );
  }

  it("codes PEGI triés numériquement : 3 → 7 → 12 → 16 → 18 (pas alpha 12 < 3 < 7)", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage
          // Passage dans un ordre exprès différent pour vérifier le tri
          items={[PEGI_18, PEGI_3, PEGI_12, PEGI_7, PEGI_16]}
          isLoading={false}
          isError={false}
        />,
      ),
    );
    // L'ordre dans le DOM doit être 3 → 7 → 12 → 16 → 18
    expect(cardTitlesInOrder(container)).toEqual([
      "PEGI 3",
      "PEGI 7",
      "PEGI 12",
      "PEGI 16",
      "PEGI 18",
    ]);
  });

  it("codes ESRB triés alpha quand non numériques : E, E10+, M, T", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage
          items={[ESRB_T, ESRB_M, ESRB_E10, ESRB_E]}
          isLoading={false}
          isError={false}
        />,
      ),
    );
    // E < E10+ < M < T en localeCompare
    expect(cardTitlesInOrder(container)).toEqual(["Everyone", "Everyone 10+", "Mature", "Teen"]);
  });

  it("codes numériques avant codes alpha dans le même organisme", () => {
    // Organisme fictif mêlant un code numérique (12) et un code alpha (M)
    const NUM = makeRating(20, "MIX", "12", "Rating 12");
    const ALPHA = makeRating(21, "MIX", "M", "Rating M");
    const { container } = render(
      withQueryClientAndRouter(
        // Ordre inversé dans les props pour forcer le tri
        <AgeRatingsIndexPage items={[ALPHA, NUM]} isLoading={false} isError={false} />,
      ),
    );
    expect(cardTitlesInOrder(container)).toEqual(["Rating 12", "Rating M"]);
  });
});

describe("AgeRatingsIndexPage — RatingCard", () => {
  it("lien vers /age-ratings/<slug>", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByRole("link", { name: /PEGI 3/ })).toHaveAttribute(
      "href",
      "/age-ratings/pegi-3",
    );
  });

  it("image officielle rendue quand rating.image est fourni", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_18_WITH_IMAGE]} isLoading={false} isError={false} />,
      ),
    );
    const img = document.querySelector("img");
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("src", "https://example.com/pegi18.png");
  });

  it("icône ShieldAlert rendu quand rating.image est null", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3]} isLoading={false} isError={false} />,
      ),
    );
    // Aucune balise img — on vérifie que le composant ne crash pas et que
    // le lien est bien présent (l'icône SVG n'est pas queryable par role).
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByRole("link", { name: /PEGI 3/ })).toBeInTheDocument();
  });

  it("sous-titre affiche le code de la classification", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_12]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("12")).toBeInTheDocument();
  });
});
