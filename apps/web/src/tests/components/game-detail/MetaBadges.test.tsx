/**
 * Tests MetaBadges — variantes (size sm/md, image vs icône, age_ratings vide).
 */

import { render, screen } from "@testing-library/react";
import { ShieldAlert } from "lucide-react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { MetaBadges } from "@/components/game-detail/MetaBadges";
import { withQueryClientAndRouter } from "../../utils";

describe("MetaBadges — variants", () => {
  it("size 'sm' (default) rend les badges compacts", () => {
    const ratings = [
      {
        age_rating: {
          label: "PEGI 18",
          code: "18",
          slug: "pegi-18",
          image: null,
          organization: { code: "PEGI" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={ratings as never} />),
    );
    expect(screen.getByText("PEGI 18")).toBeInTheDocument();
    // Pas d'image → icône ShieldAlert.
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("size 'md' avec image rend l'img au lieu de l'icône", () => {
    const ratings = [
      {
        age_rating: {
          label: "PEGI 18",
          code: "18",
          slug: "pegi-18",
          image: "https://cdn/pegi18.png",
          organization: { code: "PEGI" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={ratings as never} size="md" />),
    );
    expect(container.querySelector('img[src="https://cdn/pegi18.png"]')).toBeTruthy();
  });

  it("ne rend rien si ageRatings vide", () => {
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// MetaBadges — rendu de base (de components.test.tsx)
// ---------------------------------------------------------------------------

describe("MetaBadges", () => {
  // biome-ignore lint/suspicious/noExplicitAny: minimal shape — on construit
  // l'objet age_rating juste assez pour la rendre.
  const buildAgeRating = (
    organizationCode: string,
    code: string,
    label: string,
    slug = `${organizationCode.toLowerCase()}-${code}`,
  ): any => ({
    age_rating: {
      id: 1,
      // `organization` est désormais un objet nested {id, code, name, slug}
      // (FK RatingOrganization). Avant c'était un string.
      organization: {
        id: 1,
        code: organizationCode,
        name: organizationCode,
        slug: organizationCode.toLowerCase(),
      },
      code,
      label,
      slug,
      image: null,
    },
    descriptors: [],
  });

  it("rend rien quand la liste est vide", () => {
    const { container } = render(<MetaBadges ageRatings={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend un badge par age_rating, cliquable vers /age-ratings/<slug>", () => {
    render(
      <MemoryRouter>
        <MetaBadges
          ageRatings={[
            buildAgeRating("PEGI", "18", "PEGI 18"),
            buildAgeRating("USK", "18", "USK 18"),
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /PEGI 18/ })).toHaveAttribute(
      "href",
      "/age-ratings/pegi-18",
    );
    expect(screen.getByRole("link", { name: /USK 18/ })).toHaveAttribute(
      "href",
      "/age-ratings/usk-18",
    );
  });

  it("affiche l'icône fallback ShieldAlert quand pas d'image", () => {
    // ShieldAlert est l'icône lucide importée pour s'assurer qu'elle est
    // résolvable depuis le test (pas de side-effect si pas utilisée).
    expect(ShieldAlert).toBeDefined();
    const { container } = render(
      <MemoryRouter>
        <MetaBadges ageRatings={[buildAgeRating("PEGI", "18", "PEGI 18")]} />
      </MemoryRouter>,
    );
    // Pas d'<img> car pas d'image → seul l'icône SVG fallback
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
