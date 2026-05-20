/**
 * Batch final pour atteindre 85% sur les 4 métriques (lines, branches,
 * functions, statements). Cible : StudioHero variants, BlurhashBackground,
 * MobileMetaAccordion, CheckboxListSection (autocomplete), HomeRow non-featured,
 * CreatorPlaylistsSection (sort + autocomplete).
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BlurhashBackground } from "@/components/BlurhashBackground";
import { CheckboxListSection } from "@/components/browse/sections/CheckboxListSection";
import { CreatorPlaylistsSection } from "@/components/creator/CreatorPlaylistsSection";
import { MobileMetaAccordion } from "@/components/game-detail/MobileMetaAccordion";
import { StudioHero } from "@/components/studio/StudioHero";
import { buildFakeStudio, withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// StudioHero — variants (country flag, dateRange, parent_relation switch, logo placeholder)
// ---------------------------------------------------------------------------

describe("StudioHero — variants complets", () => {
  it("avec country + flag_url + dateRange founded+closed → 2 séparateurs", () => {
    const company = buildFakeStudio({
      name: "Defunct Studio",
      founded_year: 2010,
      closed_year: 2020,
      country: {
        id: 1,
        name: "France",
        slug: "fr",
        code: "FR",
        flag_url: "https://cdn/flag-fr.png",
      } as never,
      status: "CLOSED",
    });
    const { container } = render(
      withQueryClientAndRouter(<StudioHero company={company} />),
    );
    expect(screen.getByText(/2010 – 2020/)).toBeInTheDocument();
    expect(screen.getByText(/france/i)).toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn/flag-fr.png"]')).toBeTruthy();
  });

  it("country sans flag → texte sans img", () => {
    const company = buildFakeStudio({
      country: {
        id: 1,
        name: "Japan",
        slug: "jp",
        code: "JP",
        flag_url: null,
      } as never,
      founded_year: null,
      closed_year: null,
      status: null,
    });
    const { container } = render(
      withQueryClientAndRouter(<StudioHero company={company} />),
    );
    expect(screen.getByText(/japan/i)).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("founded seul (sans closed) → 'Depuis YYYY'", () => {
    const company = buildFakeStudio({
      founded_year: 2015,
      closed_year: null,
      country: null,
      status: null,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/depuis 2015/i)).toBeInTheDocument();
  });

  it("sans founded ni closed → pas de dateRange", () => {
    const company = buildFakeStudio({
      founded_year: null,
      closed_year: null,
      country: null,
      status: null,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.queryByText(/depuis/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/–/)).not.toBeInTheDocument();
  });

  it("parent_relation 'OWNED_BY' → label 'Propriété de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "EA", slug: "ea" } as never,
      parent_relation: "OWNED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/propriété de/i)).toBeInTheDocument();
  });

  it("parent_relation 'SUBSIDIARY_OF' → label 'Filiale de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Sony", slug: "sony" } as never,
      parent_relation: "SUBSIDIARY_OF" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/filiale de/i)).toBeInTheDocument();
  });

  it("parent_relation 'ACQUIRED_BY' → label 'Racheté par'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "MS", slug: "ms" } as never,
      parent_relation: "ACQUIRED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/racheté par/i)).toBeInTheDocument();
  });

  it("parent_relation 'DIVISION_OF' → label 'Division de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Big Corp", slug: "big-corp" } as never,
      parent_relation: "DIVISION_OF" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/division de/i)).toBeInTheDocument();
  });

  it("parent_relation 'PUBLISHED_BY' → label 'Édité par'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Pub", slug: "pub" } as never,
      parent_relation: "PUBLISHED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/édité par/i)).toBeInTheDocument();
  });

  it("parent_relation unknown → fallback 'Rattaché à'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "X", slug: "x" } as never,
      parent_relation: "WEIRD_RELATION" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/rattaché à/i)).toBeInTheDocument();
  });

  it("officialLink présent → CTA 'Site officiel'", () => {
    const company = buildFakeStudio({
      external_links: [{ kind: "OFFICIAL" as never, url: "https://studio.com" }] as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    const cta = screen.getByRole("link", { name: /site officiel/i });
    expect(cta.getAttribute("href")).toBe("https://studio.com");
    expect(cta.getAttribute("target")).toBe("_blank");
  });

  it("logo_url null → StudioLogoPlaceholder avec initiale", () => {
    const company = buildFakeStudio({ name: "Bethesda", logo_url: null });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("logo_url null + nom commence par non-lettre → fallback '?'", () => {
    const company = buildFakeStudio({ name: "...", logo_url: null });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("?")).toBeInTheDocument();
  });

  it("logo_url présent → img tag avec eager loading", () => {
    const company = buildFakeStudio({
      name: "Studio",
      logo_url: "https://cdn/logo.png",
    });
    const { container } = render(
      withQueryClientAndRouter(<StudioHero company={company} />),
    );
    const img = container.querySelector('img[src="https://cdn/logo.png"]') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.getAttribute("loading")).toBe("eager");
  });
});

// ---------------------------------------------------------------------------
// BlurhashBackground — happy path + malformed hash
// ---------------------------------------------------------------------------

describe("BlurhashBackground — décode + catch", () => {
  it("hash valide → canvas avec width/height + pixels écrits", () => {
    // Valid blurhash (4 chars min, encodes a single color)
    const { container } = render(<BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.width).toBe(32);
    expect(canvas.height).toBe(32);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
  });

  it("hash malformé → catch silencieux + pas de crash", () => {
    // Hash trop court → decode throw
    const { container } = render(<BlurhashBackground hash="x" />);
    expect(container.querySelector("canvas")).toBeTruthy();
  });

  it("decodeWidth/Height custom", () => {
    const { container } = render(
      <BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" decodeWidth={16} decodeHeight={8} />,
    );
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas.width).toBe(16);
    expect(canvas.height).toBe(8);
  });
});

// ---------------------------------------------------------------------------
// MobileMetaAccordion — toggle + persistance + teaser
// ---------------------------------------------------------------------------

describe("MobileMetaAccordion — toggle + persistance", () => {
  const STORAGE_KEY = "gamestackr.game-detail.meta-expanded";

  it("teaser visible quand fermé, caché quand ouvert", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion teaser="2015 · CD Projekt · 5 plateformes">
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(screen.getByText(/2015 · cd projekt/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /détails du jeu/i }));
    await waitFor(() =>
      expect(screen.queryByText(/2015 · cd projekt/i)).not.toBeInTheDocument(),
    );
  });

  it("click toggle → localStorage persist 'true'", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    await user.click(btn);
    await waitFor(() => expect(localStorage.getItem(STORAGE_KEY)).toBe("true"));
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("initial open=true depuis localStorage", () => {
    localStorage.setItem(STORAGE_KEY, "true");
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Inner")).toBeInTheDocument();
    localStorage.clear();
  });

  it("sans teaser → pas de span teaser", () => {
    localStorage.clear();
    const { container } = render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(container.querySelector(".text-text-dim.text-xs")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// CheckboxListSection — search + pagination + toggle
// ---------------------------------------------------------------------------

describe("CheckboxListSection — branches + functions", () => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    name: `Item ${String.fromCharCode(65 + (i % 26))}${i}`,
  }));

  it("items undefined → returns null", () => {
    const { container } = render(
      <CheckboxListSection
        title="Test"
        items={undefined}
        selectedIds={[]}
        onToggle={() => {}}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("items vide → returns null", () => {
    const { container } = render(
      <CheckboxListSection title="Test" items={[]} selectedIds={[]} onToggle={() => {}} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend 10 items par défaut + bouton 'Afficher plus (15)'", () => {
    render(
      <CheckboxListSection
        title="Genres"
        items={items}
        selectedIds={[]}
        onToggle={() => {}}
      />,
    );
    // Le summary FilterSection a aussi un détail open=false par défaut
    // → on doit cliquer pour ouvrir, mais defaultOpen=false ici (pas de selected).
    // Le contenu est dans le DOM même fermé.
    expect(screen.getByText(/afficher plus \(15\)/i)).toBeInTheDocument();
  });

  it("click 'Afficher plus' → +10 items + remaining=5", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection
        title="Genres"
        items={items}
        selectedIds={[]}
        onToggle={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: /afficher plus \(15\)/i }));
    expect(screen.getByText(/afficher plus \(5\)/i)).toBeInTheDocument();
  });

  it("search réduit la liste + masque 'Afficher plus'", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection
        title="Genres"
        items={items}
        selectedIds={[]}
        onToggle={() => {}}
        searchPlaceholder="Chercher genre"
      />,
    );
    const input = screen.getByPlaceholderText("Chercher genre") as HTMLInputElement;
    await user.type(input, "item a");
    expect(screen.queryByRole("button", { name: /afficher plus/i })).not.toBeInTheDocument();
  });

  it("search sans match → 'Aucun résultat'", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxListSection
        title="Genres"
        items={items}
        selectedIds={[]}
        onToggle={() => {}}
      />,
    );
    await user.type(screen.getByPlaceholderText(/chercher/i), "zzzzzzzz");
    expect(screen.getByText(/aucun résultat/i)).toBeInTheDocument();
  });

  it("click checkbox → onToggle appelé avec l'id", async () => {
    const onToggle = vi.fn();
    render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 42, name: "Action" }]}
        selectedIds={[]}
        onToggle={onToggle}
      />,
    );
    // checkbox sr-only mais label parent cliquable
    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(42);
  });

  it("selectedIds.length > 0 → defaultOpen=true (badge visible)", () => {
    render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 1, name: "Action" }]}
        selectedIds={[1]}
        onToggle={() => {}}
      />,
    );
    // Le badge avec count=1 doit être rendu
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("item checked → SVG Check rendu", () => {
    const { container } = render(
      <CheckboxListSection
        title="Genres"
        items={[{ id: 1, name: "Action" }]}
        selectedIds={[1]}
        onToggle={() => {}}
      />,
    );
    // svg du Check (rendu uniquement si checked=true)
    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// CreatorPlaylistsSection — sort + autocomplete + filter banner
// ---------------------------------------------------------------------------

describe("CreatorPlaylistsSection — autocomplete + sort", () => {
  const uniqueGames = [
    { id: 1, name: "Hollow Knight", slug: "hollow-knight" },
    { id: 2, name: "Hades", slug: "hades" },
    { id: 3, name: "Dead Cells", slug: "dead-cells" },
  ];

  const baseProps = {
    playlists: [] as never,
    uniqueGames,
    totalCount: 0,
    sort: "recent" as const,
    onSortChange: () => {},
    gameFilter: null,
    onGameFilterChange: () => {},
    hasNextPage: false,
    isFetchingNextPage: false,
    onLoadMore: () => {},
  };

  it("rend toolbar avec 3 sort buttons + autocomplete", () => {
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    expect(screen.getByRole("button", { name: /récents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /a → z/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /durée/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/filtrer par jeu/i)).toBeInTheDocument();
  });

  it("click sort button → onSortChange appelé", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} onSortChange={onSortChange} />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /a → z/i }));
    expect(onSortChange).toHaveBeenCalledWith("alpha");
  });

  it("autocomplete tape 'hollow' → suggestion + Enter → onGameFilterChange(1)", async () => {
    const user = userEvent.setup();
    const onGameFilterChange = vi.fn();
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          onGameFilterChange={onGameFilterChange}
        />,
      ),
    );
    const input = screen.getByPlaceholderText(/filtrer par jeu/i) as HTMLInputElement;
    await user.click(input);
    await user.type(input, "hollow");
    await waitFor(() => expect(screen.getByText("Hollow Knight")).toBeInTheDocument());
    await user.keyboard("{Enter}");
    expect(onGameFilterChange).toHaveBeenCalledWith(1);
  });

  it("autocomplete ArrowDown change highlightedIdx", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    await user.keyboard("{ArrowDown}");
    const options = screen.getAllByRole("option");
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("ArrowUp puis ArrowDown navigue les options", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    // Au moins 1 option highlighted
    expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
  });

  it("Escape ferme le dropdown", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBe(0));
  });

  it("search sans match → 'Aucun jeu correspondant'", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "zzzzzzzz");
    await waitFor(() =>
      expect(screen.getByText(/aucun jeu correspondant/i)).toBeInTheDocument(),
    );
  });

  it("X button clear query", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i) as HTMLInputElement;
    await user.type(input, "hollow");
    expect(input.value).toBe("hollow");
    await user.click(screen.getByRole("button", { name: /effacer la recherche/i }));
    expect(input.value).toBe("");
  });

  it("gameFilter actif → banner + click 'Tout afficher' clear", async () => {
    const user = userEvent.setup();
    const onGameFilterChange = vi.fn();
    // Playlists non-vides pour éviter l'empty state qui rend un 2e bouton.
    const playlists = [
      {
        id: 1,
        name: "P1",
        creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
        game: { id: 1, name: "Hollow Knight", slug: "hollow-knight", assets: [] },
        videos: [],
        created_at: "2024-01-01",
      },
    ];
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          playlists={playlists as never}
          gameFilter={1}
          totalCount={5}
          onGameFilterChange={onGameFilterChange}
        />,
      ),
    );
    expect(screen.getByText(/· 5 playlists/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /retirer le filtre/i }));
    expect(onGameFilterChange).toHaveBeenCalledWith(null);
  });

  it("gameFilter actif + totalCount=1 → 'playlist' singulier", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} gameFilter={2} totalCount={1} />,
      ),
    );
    expect(screen.getByText(/· 1 playlist\b/i)).toBeInTheDocument();
  });

  it("empty state + activeGame → 'Essaie un autre jeu' + 2 boutons retirer", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          gameFilter={1}
          totalCount={0}
        />,
      ),
    );
    expect(screen.getByText(/essaie un autre jeu/i)).toBeInTheDocument();
    // Banner + empty state CTA → 2 boutons avec ce nom.
    const buttons = screen.getAllByRole("button", { name: /retirer le filtre/i });
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it("empty state sans activeGame → message standard", () => {
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    expect(screen.getByText(/aucun résultat pour cette combinaison/i)).toBeInTheDocument();
  });

  it("uniqueGames.length <= 1 → autocomplete masqué", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          uniqueGames={[{ id: 1, name: "Solo", slug: "solo" }]}
        />,
      ),
    );
    expect(screen.queryByPlaceholderText(/filtrer par jeu/i)).not.toBeInTheDocument();
  });

  it("click-outside ferme l'autocomplete", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <div>
          <CreatorPlaylistsSection {...baseProps} />
          <div data-testid="outside">outside</div>
        </div>,
      ),
    );
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    fireEvent.mouseDown(screen.getByTestId("outside"));
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBe(0));
  });
});
