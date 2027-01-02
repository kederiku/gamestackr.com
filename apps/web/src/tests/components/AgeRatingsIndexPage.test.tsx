/**
 * Tests AgeRatingsIndexPage — groupage par organisme, tri intra-bucket,
 * header compteurs, états loading/error/vide, rendu RatingCard.
 *
 * WHY : composant à props directes, pas besoin de MSW. Les logiques de
 *   groupage et de tri sont non triviales (numérique vs alpha) et méritent
 *   d'être verrouillées : un changement de sort casserait l'ordre PEGI.
 */

import type { AgeRating } from "@gamestackr/api-client";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

it("réutilise les classifications quand tout un organisme reste visible", async () => {
  const readLabel = vi.fn(() => PEGI_3.label);
  const items = [
    {
      ...PEGI_3,
      get label() {
        return readLabel();
      },
    },
    PEGI_7,
  ];
  render(
    withQueryClientAndRouter(
      <AgeRatingsIndexPage items={items} isLoading={false} isError={false} />,
    ),
  );
  readLabel.mockClear();
  await userEvent.setup().type(screen.getByRole("searchbox"), "pegi");
  expect(screen.getByRole("status")).toHaveTextContent("2 classifications");
  expect(readLabel).toHaveBeenCalledTimes(0);
});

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
  it("retrouve une classification par son organisme et son code, même s'ils ne figurent pas dans son libellé", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_3, ESRB_M, ESRB_E]} isLoading={false} isError={false} />,
      ),
    );
    await user.type(screen.getByRole("searchbox", { name: /classification/i }), "esrb m");
    expect(screen.getByRole("status")).toHaveTextContent("1 classification · 1 organisme");
    expect(screen.getByRole("link", { name: /Mature/ })).toHaveAttribute(
      "href",
      "/age-ratings/esrb-M",
    );
    expect(screen.queryByRole("heading", { name: "PEGI" })).not.toBeInTheDocument();
    expect(screen.queryByText("Everyone")).not.toBeInTheDocument();
  });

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

  it("montre le code en cas d'échec de l'image sans le répéter à la lecture", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[PEGI_18_WITH_IMAGE]} isLoading={false} isError={false} />,
      ),
    );
    fireEvent.error(screen.getByAltText(""));
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByText("18")).toBeVisible();
    expect(screen.getByRole("link", { name: "PEGI 18" })).toBeVisible();
  });

  it("conserve le code et son signe + à côté du libellé et accorde le nombre de niveaux", () => {
    render(
      withQueryClientAndRouter(
        <AgeRatingsIndexPage items={[ESRB_E, ESRB_E10]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText("2 niveaux")).toBeVisible();
    expect(screen.getByRole("link", { name: "E10+ Everyone 10+" })).toBeVisible();
  });
});
