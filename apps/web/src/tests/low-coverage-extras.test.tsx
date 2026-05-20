/**
 * Tests visant les fichiers à faible couverture identifiés post-Phase 5 :
 * HomeRow / FilterSheet / SortMenu / StudioFamily / StudioLogoEvolution /
 * StudiosIndexTopCard. Objectif : approcher 85% lines.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { SortMenu } from "@/components/browse/SortMenu";
import { HomeRow } from "@/components/HomeRow";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { StudioLogoEvolution } from "@/components/studio/StudioLogoEvolution";
import { withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// HomeRow — dispatch tag/genre/franchise + featured lazy mount
// ---------------------------------------------------------------------------

describe("HomeRow — dispatch + featured", () => {
  it("dispatch kind=tag rend une FilteredRow (featured monté immédiatement)", async () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie",
      key: "tag:1",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    // featured=true → mounted true au render → titre visible immédiatement.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /indie/i })).toBeInTheDocument(),
    );
  });

  it("dispatch kind=genre rend le titre du genre", async () => {
    const row = {
      kind: "genre" as const,
      id: 2,
      slug: "rpg",
      title: "RPG",
      key: "genre:2",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /^RPG$/i })).toBeInTheDocument(),
    );
  });

  it("dispatch kind=franchise rend le titre de la franchise", async () => {
    const row = {
      kind: "franchise" as const,
      id: 3,
      slug: "witcher",
      title: "Witcher",
      key: "franchise:3",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /witcher/i })).toBeInTheDocument(),
    );
  });

  it("non-featured démarre lazy (placeholder min-h, pas de titre)", () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie Section",
      key: "tag:1",
    };
    const { container } = render(withQueryClientAndRouter(<HomeRow row={row} />));
    // Avant viewport-enter, le motion.section placeholder est rendu mais
    // sans contenu titré (lazy mount). Le contenu réel ne paraît qu'après
    // que IntersectionObserver tire onViewportEnter.
    expect(screen.queryByRole("heading", { name: /indie section/i })).not.toBeInTheDocument();
    // Au moins le placeholder section est présent.
    expect(container.querySelector("section")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// FilterSheet — open/close + Escape + scroll lock
// ---------------------------------------------------------------------------

const noopFilters = {
  applied: {
    ordering: "-created_at" as const,
    genreIds: [],
    tagIds: [],
    platformIds: [],
    studioIds: [],
    franchiseId: undefined,
    yearMin: undefined,
    yearMax: undefined,
  },
  filters: {
    search: undefined,
    ordering: "-created_at" as const,
    genres: undefined,
    tags: undefined,
    platforms: undefined,
    companies: undefined,
    franchise: undefined,
    year_min: undefined,
    year_max: undefined,
  },
  hasActiveFilters: false,
  search: "",
  setSearch: vi.fn(),
  setOrdering: vi.fn(),
  toggleGenre: vi.fn(),
  toggleTag: vi.fn(),
  togglePlatform: vi.fn(),
  toggleStudio: vi.fn(),
  setFranchise: vi.fn(),
  setYearRange: vi.fn(),
  removeOne: vi.fn(),
  clearAll: vi.fn(),
};

describe("FilterSheet — open/close (P1)", () => {
  it("ne rend rien quand open=false", () => {
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={false} onClose={vi.fn()} />,
      ),
    );
    expect(screen.queryByRole("dialog", { name: /filtres/i })).not.toBeInTheDocument();
  });

  it("rend le dialog quand open=true avec h2 'Filtres'", () => {
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={vi.fn()} />,
      ),
    );
    expect(screen.getByRole("dialog", { name: /filtres/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^filtres$/i })).toBeInTheDocument();
  });

  it("click sur close button → onClose appelé", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={onClose} />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /fermer les filtres/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape ferme via onClose", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={onClose} />,
      ),
    );
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("body overflow lock à l'ouverture, restore à la fermeture", () => {
    const originalOverflow = document.body.style.overflow;
    const { rerender } = render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={vi.fn()} />,
      ),
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={false} onClose={vi.fn()} />,
      ),
    );
    // Au cleanup du useEffect, le body overflow est restauré.
    expect(document.body.style.overflow).toBe(originalOverflow);
  });
});

// ---------------------------------------------------------------------------
// SortMenu — dropdown open + select option
// ---------------------------------------------------------------------------

describe("SortMenu — dropdown interaction (P1)", () => {
  it("affiche le label de l'option active dans le trigger", () => {
    render(withQueryClientAndRouter(<SortMenu ordering="name" onChange={vi.fn()} />));
    expect(screen.getByRole("button", { name: /A → Z/i })).toBeInTheDocument();
  });

  it("click trigger ouvre le menu listbox", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    expect(screen.getByRole("listbox", { name: /trier par/i })).toBeInTheDocument();
    // Les 5 options visibles.
    expect(screen.getAllByRole("option").length).toBe(5);
  });

  it("click sur option appelle onChange et ferme le menu", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={onChange} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));

    // Click l'option "A → Z" — option role visible dans le menu déplié.
    const options = screen.getAllByRole("option");
    const alpha = options.find((o) => o.textContent?.includes("A → Z"));
    if (alpha) await user.click(alpha);

    expect(onChange).toHaveBeenCalledWith("name");
    // Le menu se ferme après sélection.
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
  });

  it("Escape ferme le menu", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SortMenu ordering="-created_at" onChange={vi.fn()} />));
    await user.click(screen.getByRole("button", { name: /récents/i }));
    expect(screen.getByRole("listbox", { name: /trier par/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("listbox", { name: /trier par/i })).not.toBeInTheDocument(),
    );
  });
});

// ---------------------------------------------------------------------------
// StudioFamily — parent + children + show all
// ---------------------------------------------------------------------------

describe("StudioFamily — branches rendering", () => {
  it("ne rend rien si pas de parent ni de children", () => {
    const { container } = render(
      withQueryClientAndRouter(<StudioFamily parent={null} children={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend la maison mère si parent présent", () => {
    const parent = {
      id: 1,
      name: "Embracer Group",
      slug: "embracer",
      logo_url: null,
      status: "ACTIVE" as const,
    };
    render(withQueryClientAndRouter(<StudioFamily parent={parent as never} children={[]} />));
    expect(screen.getByText(/maison mère/i)).toBeInTheDocument();
    expect(screen.getByText("Embracer Group")).toBeInTheDocument();
  });

  it("rend la liste des filiales avec count", () => {
    const children = Array.from({ length: 3 }, (_, i) => ({
      id: i + 10,
      name: `Studio ${i}`,
      slug: `studio-${i}`,
      logo_url: null,
      status: "ACTIVE" as const,
    }));
    render(
      withQueryClientAndRouter(
        <StudioFamily parent={null} children={children as never} />,
      ),
    );
    expect(screen.getByText(/filiales/i)).toBeInTheDocument();
    expect(screen.getByText("(3)")).toBeInTheDocument();
    expect(screen.getByText("Studio 0")).toBeInTheDocument();
  });

  it("affiche 'Afficher les N restantes' au-delà de 12 filiales", async () => {
    const user = userEvent.setup();
    const children = Array.from({ length: 15 }, (_, i) => ({
      id: i + 10,
      name: `Studio ${i}`,
      slug: `studio-${i}`,
      logo_url: null,
      status: "ACTIVE" as const,
    }));
    render(
      withQueryClientAndRouter(
        <StudioFamily parent={null} children={children as never} />,
      ),
    );
    // 12 visibles, 3 cachés derrière le bouton.
    const btn = screen.getByRole("button", { name: /afficher les 3 restantes/i });
    expect(btn).toBeInTheDocument();
    await user.click(btn);
    // Après click, les 3 restants sont visibles.
    expect(screen.getByText("Studio 14")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudioLogoEvolution — frise logos
// ---------------------------------------------------------------------------

describe("StudioLogoEvolution", () => {
  it("ne rend rien si pas de logo_history ni logo_url courant", () => {
    const company = { logo_url: null, logo_history: [] };
    const { container } = render(<StudioLogoEvolution company={company as never} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend le logo courant si logo_url présent", () => {
    const company = {
      logo_url: "https://example.com/logo.png",
      logo_history: [],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByRole("heading", { name: /évolution du logo/i })).toBeInTheDocument();
    expect(screen.getByText(/^Actuel$/)).toBeInTheDocument();
  });

  it("rend la frise complète avec history + logo courant", () => {
    const company = {
      logo_url: "https://example.com/current.png",
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: 1990,
          valid_to_year: 2000,
          comment: "Ancien logo",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("1990–2000")).toBeInTheDocument();
    expect(screen.getByText("Actuel")).toBeInTheDocument();
    // Count h2 (1 history + 1 current = 2).
    expect(screen.getByText("(2)")).toBeInTheDocument();
  });

  it("rend 'Depuis 1990' quand seul from est présent", () => {
    const company = {
      logo_url: null,
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: 1990,
          valid_to_year: null,
          comment: "",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("Depuis 1990")).toBeInTheDocument();
  });

  it("rend 'Avant 2000' quand seul to est présent", () => {
    const company = {
      logo_url: null,
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: null,
          valid_to_year: 2000,
          comment: "",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("Avant 2000")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudiosIndexTopCard — was at 4.87%
// ---------------------------------------------------------------------------

describe("StudiosIndexTopCard — variants", () => {
  it("rend l'initiale fallback quand pas de logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      games_count: 5,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("T")).toBeInTheDocument();
    expect(screen.getByText("Team Cherry")).toBeInTheDocument();
    expect(screen.getByText(/5 jeux/i)).toBeInTheDocument();
  });

  it("rend l'image du logo quand logo_url présent", () => {
    const studio = {
      id: 1,
      name: "Naughty Dog",
      slug: "naughty-dog",
      logo_url: "https://example.com/nd.png",
      games_count: 12,
    };
    const { container } = render(
      withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://example.com/nd.png");
  });

  it("singular '1 jeu' quand games_count=1", () => {
    const studio = {
      id: 1,
      name: "Solo Studio",
      slug: "solo",
      logo_url: null,
      games_count: 1,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("1 jeu")).toBeInTheDocument();
  });
});
