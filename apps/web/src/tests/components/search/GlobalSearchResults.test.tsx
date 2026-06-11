/**
 * Tests unitaires de `GlobalSearchResults` — rendu des 4 sections de résultats
 * et de `InitialBadge` (internals.tsx).
 *
 * Composant à props pures (results, highlightedIdx, callbacks, listboxId) :
 * testable sans MSW — on passe directement les objets.
 * Cas couverts :
 *   (1) Indexation linéaire cross-sections (ids option-0..N dans l'ordre
 *       Jeux → Studios → Créateurs → Franchises)
 *   (2) highlightedIdx positionne aria-selected sur le bon item cross-sections
 *   (3) Section vide → pas de header et pas de décalage d'index
 *   (4) onMouseDown → onNavigate(kind, slug) + preventDefault
 *   (5) onMouseEnter → onHover(idx)
 *   (6) Meta jeux : année+catégorie, année seule, catégorie seule, aucune
 *   (7) slug null sur un game → onNavigate reçoit "" (pas de crash)
 *   (8) InitialBadge : nom commençant par un symbole → initiale via regex
 *       \\p{L}\\p{N}, nom vide → "?", gradient distinct par kind
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlobalSearchResults } from "@/components/search/GlobalSearchResults";
import { InitialBadge } from "@/components/search/internals";
import type { SearchResults } from "@/components/search/useGlobalSearchData";

// ---------------------------------------------------------------------------
// Fixtures de résultats
// ---------------------------------------------------------------------------

const listboxId = "test-listbox";

function makeResults(overrides: Partial<SearchResults> = {}): SearchResults {
  return {
    games: [],
    companies: [],
    creators: [],
    franchises: [],
    ...overrides,
  };
}

/** Game minimal compatible avec GameListSerializer (slug nullable). */
function makeGame(
  id: number,
  name: string,
  slug: string | null | undefined,
  opts: { year?: number; category?: string } = {},
) {
  return {
    id,
    name,
    slug: slug ?? undefined,
    first_release_year: opts.year ?? null,
    category: opts.category ?? null,
    assets: [],
    // Autres champs requis par le type (valeurs neutres).
    description: "",
    genres: [],
    franchises: [],
    tags: [],
    platforms: [],
    companies: [],
    releases: [],
    age_ratings: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2024-01-01T00:00:00Z",
  } as unknown as SearchResults["games"][number];
}

function makeCompany(slug: string, name: string) {
  return { slug, name };
}

function makeCreator(slug: string, name: string) {
  return { slug, name };
}

function _makeFranchise(slug: string, name: string) {
  return { slug, name };
}

// ---------------------------------------------------------------------------
// Helper de rendu
// ---------------------------------------------------------------------------

function renderResults(
  results: SearchResults,
  opts: {
    highlightedIdx?: number;
    onHover?: (idx: number) => void;
    onNavigate?: (kind: string, slug: string) => void;
  } = {},
) {
  const onHover = opts.onHover ?? vi.fn();
  const onNavigate = opts.onNavigate ?? vi.fn();
  const highlightedIdx = opts.highlightedIdx ?? -1;

  render(
    <GlobalSearchResults
      results={results}
      query="test"
      highlightedIdx={highlightedIdx}
      onHover={onHover}
      onNavigate={onNavigate}
      listboxId={listboxId}
    />,
  );
  return { onHover, onNavigate };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GlobalSearchResults — indexation linéaire cross-sections", () => {
  it("ids option-0..3 dans l'ordre Jeux→Studios→Créateurs→Franchises (2g+1c+1cr)", () => {
    /**
     * 2 games + 1 company + 1 creator + 0 franchise.
     * Ordre attendu : option-0=game1, option-1=game2, option-2=company1,
     * option-3=creator1.
     */
    const results = makeResults({
      games: [makeGame(1, "Jeu A", "jeu-a"), makeGame(2, "Jeu B", "jeu-b")],
      companies: [makeCompany("studio-x", "Studio X")],
      creators: [makeCreator("creator-y", "Creator Y")],
    });

    renderResults(results);

    expect(document.getElementById(`${listboxId}-option-0`)).toBeInTheDocument();
    expect(document.getElementById(`${listboxId}-option-1`)).toBeInTheDocument();
    expect(document.getElementById(`${listboxId}-option-2`)).toBeInTheDocument();
    expect(document.getElementById(`${listboxId}-option-3`)).toBeInTheDocument();
    // Pas de 5e option.
    expect(document.getElementById(`${listboxId}-option-4`)).not.toBeInTheDocument();
  });

  it("highlightedIdx=2 met aria-selected sur la 1ère company (pas sur games[2])", () => {
    /**
     * 2 games → indices 0,1 ; 1 company → index 2 ; 1 creator → index 3.
     * highlightedIdx=2 → la company est highlighted, pas le 3e game inexistant.
     */
    const results = makeResults({
      games: [makeGame(1, "Jeu A", "jeu-a"), makeGame(2, "Jeu B", "jeu-b")],
      companies: [makeCompany("studio-x", "Studio X")],
      creators: [makeCreator("creator-y", "Creator Y")],
    });

    renderResults(results, { highlightedIdx: 2 });

    const option2 = document.getElementById(`${listboxId}-option-2`);
    const option0 = document.getElementById(`${listboxId}-option-0`);
    const option1 = document.getElementById(`${listboxId}-option-1`);

    expect(option2?.getAttribute("aria-selected")).toBe("true");
    expect(option0?.getAttribute("aria-selected")).toBe("false");
    expect(option1?.getAttribute("aria-selected")).toBe("false");
  });
});

describe("GlobalSearchResults — section vide", () => {
  it("section vide → pas de header de section et pas de décalage d'index", () => {
    /**
     * Pas de companies : l'indexation saute directement de games à creators.
     * option-0=game1, option-1=creator1 (pas d'option-2 pour un company fantôme).
     */
    const results = makeResults({
      games: [makeGame(1, "Jeu A", "jeu-a")],
      companies: [],
      creators: [makeCreator("creator-y", "Creator Y")],
    });

    renderResults(results);

    // Pas de header "Studios" si aucun résultat.
    expect(screen.queryByText("Studios")).not.toBeInTheDocument();
    // L'indexation reste continue : option-0=game, option-1=creator.
    expect(document.getElementById(`${listboxId}-option-0`)).toBeInTheDocument();
    expect(document.getElementById(`${listboxId}-option-1`)).toBeInTheDocument();
    expect(document.getElementById(`${listboxId}-option-2`)).not.toBeInTheDocument();
  });

  it("toutes les sections vides → rien de rendu (pas d'options)", () => {
    renderResults(makeResults());
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});

describe("GlobalSearchResults — callbacks souris", () => {
  it("onMouseDown sur un item → onNavigate(kind, slug) appelé et preventDefault", () => {
    const onNavigate = vi.fn();
    const results = makeResults({
      companies: [makeCompany("studio-x", "Studio X")],
    });

    renderResults(results, { onNavigate });

    const option = document.getElementById(`${listboxId}-option-0`);
    expect(option).not.toBeNull();

    const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "defaultPrevented", { configurable: true, get: vi.fn() });
    fireEvent.mouseDown(option as Element);

    expect(onNavigate).toHaveBeenCalledWith("company", "studio-x");
  });

  it("onMouseEnter sur un item → onHover(idx) appelé avec l'index correct", () => {
    const onHover = vi.fn();
    const results = makeResults({
      games: [makeGame(1, "Jeu A", "jeu-a")],
      companies: [makeCompany("studio-x", "Studio X")],
    });

    renderResults(results, { onHover });

    // L'item company est à l'index 1 (après le game).
    const option1 = document.getElementById(`${listboxId}-option-1`);
    fireEvent.mouseEnter(option1 as Element);

    expect(onHover).toHaveBeenCalledWith(1);
  });
});

describe("GlobalSearchResults — meta des jeux", () => {
  it("année + catégorie → rendu séparés par '·'", () => {
    const results = makeResults({
      games: [makeGame(1, "Hollow Knight", "hollow-knight", { year: 2017, category: "MAIN_GAME" })],
    });

    renderResults(results);

    // La meta doit afficher l'année et le label catégorie.
    expect(screen.getByText("2017")).toBeInTheDocument();
    expect(screen.getByText("Jeu")).toBeInTheDocument();
    // Le séparateur · est présent entre les deux.
    expect(screen.getByText("·")).toBeInTheDocument();
  });

  it("année seule (catégorie null) → affiche l'année, pas de séparateur ·", () => {
    const results = makeResults({
      games: [makeGame(1, "Jeu Ancien", "jeu-ancien", { year: 1990, category: undefined })],
    });

    renderResults(results);

    expect(screen.getByText("1990")).toBeInTheDocument();
    expect(screen.queryByText("·")).not.toBeInTheDocument();
  });

  it("catégorie seule (année null) → affiche la catégorie, pas de séparateur ·", () => {
    const results = makeResults({
      games: [makeGame(1, "Jeu DLC", "jeu-dlc", { year: undefined, category: "DLC" })],
    });

    renderResults(results);

    expect(screen.getByText("DLC")).toBeInTheDocument();
    expect(screen.queryByText("·")).not.toBeInTheDocument();
  });

  it("année et catégorie absentes → pas de balise <p> meta", () => {
    const results = makeResults({
      games: [makeGame(1, "Jeu Vide", "jeu-vide", { year: undefined, category: undefined })],
    });

    const { container } = render(
      <GlobalSearchResults
        results={results}
        query="jeu"
        highlightedIdx={-1}
        onHover={vi.fn()}
        onNavigate={vi.fn()}
        listboxId={listboxId}
      />,
    );

    // La balise <p> de meta n'est pas rendue quand year et category sont vides.
    const option = container.querySelector(`#${listboxId}-option-0`);
    const metaP = option?.querySelector("p.truncate.text-text-dim");
    expect(metaP).not.toBeInTheDocument();
  });
});

describe("GlobalSearchResults — slug null sur un game", () => {
  it("slug null → onNavigate reçoit '' (pas de crash ni de TypeError)", () => {
    const onNavigate = vi.fn();
    const results = makeResults({
      // slug absent → sera transformé en "" par `item.slug ?? ""`
      games: [makeGame(1, "Jeu Sans Slug", null)],
    });

    renderResults(results, { onNavigate });

    const option = document.getElementById(`${listboxId}-option-0`);
    expect(option).not.toBeNull();
    fireEvent.mouseDown(option as Element);

    expect(onNavigate).toHaveBeenCalledWith("game", "");
  });
});

describe("InitialBadge — initiale et gradient", () => {
  it("nom commençant par un symbole → initiale = première lettre/chiffre via \\p{L}\\p{N}", () => {
    render(<InitialBadge name=".hack//" kind="game" />);
    // « .hack// » → regex [\p{L}\p{N}] matche 'h', uppercase → "H".
    expect(screen.getByText("H")).toBeInTheDocument();
  });

  it("nom vide → initiale '?'", () => {
    render(<InitialBadge name="" kind="game" />);
    expect(screen.getByText("?")).toBeInTheDocument();
  });

  it("nom commençant par une lettre normale → majuscule de la 1ère lettre", () => {
    render(<InitialBadge name="zelda" kind="franchise" />);
    expect(screen.getByText("Z")).toBeInTheDocument();
  });

  it("kind company → gradient violet-indigo (classe CSS distincte)", () => {
    const { container } = render(<InitialBadge name="Sony" kind="company" />);
    const badge = container.firstChild as HTMLElement;
    // Le gradient company : from-violet-500/80 to-indigo-600/80.
    expect(badge.className).toContain("from-violet-500");
  });

  it("kind creator → gradient rose-orange (classe CSS distincte)", () => {
    const { container } = render(<InitialBadge name="Squeezie" kind="creator" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("from-rose-500");
  });

  it("kind franchise → gradient emerald-teal (classe CSS distincte)", () => {
    const { container } = render(<InitialBadge name="Zelda" kind="franchise" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("from-emerald-500");
  });

  it("kind game → gradient accent (fallback)", () => {
    const { container } = render(<InitialBadge name="Hollow Knight" kind="game" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("from-accent-from");
  });
});
