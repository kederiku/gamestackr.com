import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GameHero } from "@/components/game-detail/GameHero";
import { withQueryClientAndRouter } from "../../utils";

// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "test-game",
  name: "Test Game",
  description: undefined,
  category: "MAIN_GAME",
  first_release_year: undefined,
  parent_game: null,
  genres: [],
  franchises: [],
  tags: [],
  companies: [],
  releases: [],
  age_ratings: [],
  assets: [],
  children: [],
  ...overrides,
});

describe("GameHero", () => {
  it("permet de rejoindre le catalogue en arrivant directement sur la fiche", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame()} />));
    expect(screen.getByRole("link", { name: "Retour au catalogue" })).toHaveAttribute(
      "href",
      "/browse",
    );
  });
  it("propose un retour à la page précédente si le routeur a déjà un historique interne", () => {
    const initial = window.history.state;
    try {
      window.history.replaceState({ idx: 1, key: "history-key" }, "");
      render(withQueryClientAndRouter(<GameHero game={buildGame()} />));
      expect(
        screen.getByRole("button", { name: "Retour à la page précédente" }),
      ).toBeInTheDocument();
    } finally {
      window.history.replaceState(initial, "");
    }
  });

  it("affiche le titre du jeu en h1", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame({ name: "Cyberpunk 2077" })} />));
    expect(screen.getByRole("heading", { level: 1, name: "Cyberpunk 2077" })).toBeInTheDocument();
  });

  it("affiche année + studio principal sur la ligne meta", () => {
    const game = buildGame({
      first_release_year: 2020,
      companies: [
        { role: "DEVELOPER", company: { id: 1, name: "CD Projekt Red", slug: "cd-projekt-red" } },
        { role: "PUBLISHER", company: { id: 2, name: "CD Projekt", slug: "cd-projekt" } },
      ],
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByText("2020")).toBeInTheDocument();
    expect(screen.getByText("CD Projekt Red")).toBeInTheDocument();
    // L'éditeur (publisher) n'est pas affiché dans le hero — seul le studio principal.
    expect(screen.queryByText("CD Projekt", { exact: true })).not.toBeInTheDocument();
  });

  it("affiche le lien retour vers le parent quand category=DLC", () => {
    const game = buildGame({
      category: "DLC",
      parent_game: { id: 99, name: "Elden Ring", slug: "elden-ring" },
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByRole("button", { name: /DLC de Elden Ring/i })).toBeInTheDocument();
  });

  it("affiche 'Remake de X' pour category=REMAKE", () => {
    const game = buildGame({
      category: "REMAKE",
      parent_game: { id: 50, name: "Resident Evil 4", slug: "resident-evil-4" },
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByRole("button", { name: /Remake de Resident Evil 4/i })).toBeInTheDocument();
  });

  it("rend un bouton 'Voir plus' qui bascule en 'Voir moins' quand la description est clampée", async () => {
    // jsdom ne calcule pas le layout, donc scrollHeight/clientHeight retournent
    // toujours 0. Pour tester la détection dynamique du clamp, on simule un
    // dépassement (scrollHeight > clientHeight) via Object.defineProperty
    // sur le prototype. On nettoie ensuite via `delete` (les props n'existent
    // pas natively sur HTMLElement.prototype dans jsdom, donc on supprime
    // pour revenir au comportement par défaut).
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get: () => 200,
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get: () => 60,
    });
    try {
      const user = userEvent.setup();
      const game = buildGame({
        description: "Une description suffisamment longue pour être clampée.",
      });
      render(withQueryClientAndRouter(<GameHero game={game} />));
      const toggle = await screen.findByRole("button", { name: "Voir plus" });
      // Pattern disclosure : aria-expanded="false" au mount, aria-controls
      // pointe vers le <p id="game-hero-description">.
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(toggle.getAttribute("aria-controls")).toBe("game-hero-description");
      // Le <p> ciblé existe bien dans le DOM avec l'id attendu.
      expect(document.getElementById("game-hero-description")).toBeTruthy();

      await user.click(toggle);
      const expanded = screen.getByRole("button", { name: "Voir moins" });
      // Après click : aria-expanded sync à "true".
      expect(expanded.getAttribute("aria-expanded")).toBe("true");
      expect(expanded.getAttribute("aria-controls")).toBe("game-hero-description");

      await user.click(expanded);
      const collapsed = screen.getByRole("button", { name: "Voir plus" });
      expect(collapsed.getAttribute("aria-expanded")).toBe("false");
    } finally {
      delete (HTMLElement.prototype as unknown as { scrollHeight?: number }).scrollHeight;
      delete (HTMLElement.prototype as unknown as { clientHeight?: number }).clientHeight;
    }
  });

  it("ne rend PAS de bouton 'Voir plus' quand la description tient dans le clamp", () => {
    // Pas de mock scrollHeight ici : jsdom retourne 0 par défaut, donc
    // isClamped reste false → bouton non rendu. C'est exactement le
    // comportement attendu côté browser pour une description courte.
    const game = buildGame({
      description: "Une description courte qui tient dans 3 lignes mobile.",
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.queryByRole("button", { name: /Voir plus/ })).not.toBeInTheDocument();
  });

  it("ne rend pas la description si game.description est null/undefined", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame({ description: null })} />));
    expect(screen.queryByRole("button", { name: /Voir plus/ })).not.toBeInTheDocument();
  });

  it("rend le bouton 'Signaler une erreur' dans le hero (visible sans scroll)", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame({ id: 42, name: "Celeste" })} />));
    expect(screen.getByRole("button", { name: /signaler une erreur/i })).toBeInTheDocument();
  });

  // ---------------- Sous-titre "Titre original <nom original>" ----------------

  it("affiche le sous-titre 'Titre original <original>' quand un alias kind=ORIGINAL différent existe", () => {
    const game = buildGame({
      name: "Le Vaillant Petit Page",
      alternative_names: [
        {
          name: "The Plucky Squire",
          kind: "ORIGINAL",
          language: "en",
          comment: "Titre original anglais",
        },
      ],
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    // Le H1 reste le name principal
    expect(
      screen.getByRole("heading", { level: 1, name: "Le Vaillant Petit Page" }),
    ).toBeInTheDocument();
    // Le sous-titre "Titre original The Plucky Squire" est rendu dessous
    expect(screen.getByText(/Titre original/i)).toBeInTheDocument();
    expect(screen.getByText("The Plucky Squire")).toBeInTheDocument();
  });

  it("ne rend PAS de sous-titre si aucun alias ORIGINAL", () => {
    const game = buildGame({
      name: "Hades",
      alternative_names: [{ name: "HZ", kind: "ALIAS", language: "", comment: "" }],
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.queryByText(/Titre original/i)).not.toBeInTheDocument();
  });

  it("ne rend PAS de sous-titre si l'ORIGINAL est identique au name principal", () => {
    const game = buildGame({
      name: "Hades",
      alternative_names: [{ name: "Hades", kind: "ORIGINAL", language: "en", comment: "" }],
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.queryByText(/Titre original/i)).not.toBeInTheDocument();
  });

  it("ne rend PAS de sous-titre quand alternative_names est absent (legacy API)", () => {
    // Régression : avant l'ajout d'alternative_names sur le serializer, le
    // champ pouvait être absent du payload. Le composant ne doit pas crasher.
    render(withQueryClientAndRouter(<GameHero game={buildGame({ name: "Cyberpunk 2077" })} />));
    expect(screen.queryByText(/Titre original/i)).not.toBeInTheDocument();
  });
});
