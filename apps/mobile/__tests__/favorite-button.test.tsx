/**
 * Tests du composant FavoriteButton (apps/mobile/src/components/FavoriteButton.tsx).
 *
 * Couvre :
 *   - Aucun mur de connexion : un visiteur anonyme toggle directement (le hook
 *     useFavorites route vers le path local) — plus de toast ni de push('/login').
 *   - Tap → état optimiste basculé + toggle(entry) appelé avec le snapshot complet.
 *   - Réalignement sur la vérité (cache / AsyncStorage) : quand `active` rejoint
 *     l'état optimiste, l'override se reset (useEffect).
 *   - Labels par type (game / video) et accessibilityState.selected.
 *   - Variantes pill et icon rendent toutes deux un bouton accessible.
 *
 * On stub useFavorites (couvert dans useFavorites.test.tsx) pour isoler la
 * logique propre au composant.
 */

import type { FavoriteEntry } from "@gamestackr/api-client";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { FavoriteButton } from "@/components/FavoriteButton";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Stubs des dépendances ───────────────────────────────────────────────────

// useColors : retourne les clés consommées par FavoriteButton.
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ text: "#ffffff", accentTo: "#7c3aed", textMuted: "#888888" }),
}));

// expo-haptics : déjà mocké globalement (jest.setup.ts), pas de redéclaration.

// useFavorites : piloté par mockIsFavorite / mockToggle pour isoler le composant.
let mockIsFavoriteReturn = false;
const mockToggle = jest.fn();
jest.mock("@/favorites/useFavorites", () => ({
  useFavorites: () => ({
    isFavorite: () => mockIsFavoriteReturn,
    toggle: mockToggle,
  }),
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

const gameEntry: FavoriteEntry = {
  type: "game",
  targetId: 1,
  addedAt: "",
  serverId: null,
  game: { id: 1, name: "Zelda", slug: "zelda", assets: [] } as unknown as FavoriteEntry["game"],
  video: null,
};

const videoEntry: FavoriteEntry = {
  type: "video",
  targetId: 2,
  addedAt: "",
  serverId: null,
  game: null,
  video: {
    id: 2,
    youtube_id: "yt-2",
    name: "Épisode 1",
    thumbnail_url: "",
    playlist_id: 1,
    game_name: "Zelda",
    game_slug: "zelda",
  },
};

/** Rend FavoriteButton en s'appuyant sur renderWithProviders (QueryClient + SafeArea). */
function renderBtn(props: Parameters<typeof FavoriteButton>[0] = { entry: gameEntry }) {
  return renderWithProviders(<FavoriteButton {...props} />, { toast: false });
}

describe("FavoriteButton", () => {
  beforeEach(() => {
    mockIsFavoriteReturn = false;
    mockToggle.mockReset();
    // mockRouter est remis à zéro automatiquement par jest.setup.ts
  });

  // ─── Plus de mur de connexion ─────────────────────────────────────────────

  it("anonyme : tap appelle toggle(entry) — sauvegarde locale, pas de mur de login", () => {
    renderBtn();
    fireEvent.press(screen.getByRole("button"));
    expect(mockToggle).toHaveBeenCalledTimes(1);
    expect(mockToggle).toHaveBeenCalledWith(gameEntry);
  });

  it("anonyme : tap ne redirige PLUS vers /login", () => {
    renderBtn();
    fireEvent.press(screen.getByRole("button"));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  // ─── Toggle + état optimiste ──────────────────────────────────────────────

  it("non-favori : tap bascule immédiatement l'état optimiste", async () => {
    mockIsFavoriteReturn = false;

    renderBtn({ entry: gameEntry });

    // Avant le tap : label « Sauvegarder » (not selected)
    expect(screen.getByRole("button").props.accessibilityState.selected).toBe(false);

    fireEvent.press(screen.getByRole("button"));

    // Après le tap : état optimiste = true → label « Sauvegardé »
    await waitFor(() => {
      expect(screen.getByRole("button").props.accessibilityState.selected).toBe(true);
    });
  });

  it("tap appelle toggle avec le snapshot complet", () => {
    renderBtn({ entry: videoEntry });
    fireEvent.press(screen.getByRole("button"));

    expect(mockToggle).toHaveBeenCalledTimes(1);
    expect(mockToggle).toHaveBeenCalledWith(videoEntry);
  });

  // ─── Réalignement optimiste ───────────────────────────────────────────────

  it("l'état optimiste se reset quand active se réaligne (mutation propagée)", async () => {
    // Simule : active=false → tap → optimistic=true → la vérité confirme
    // (active passe à true) → useEffect voit optimistic===active → reset
    // optimistic à null (re-rend depuis active).
    mockIsFavoriteReturn = false;

    const { rerender } = renderWithProviders(<FavoriteButton entry={gameEntry} />, {
      toast: false,
    });

    // Tap : optimiste passe à true
    fireEvent.press(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("button").props.accessibilityState.selected).toBe(true),
    );

    // La vérité confirme : active devient true (même valeur que optimistic) →
    // useEffect doit reset optimistic à null (pas de flicker).
    mockIsFavoriteReturn = true;
    rerender(<FavoriteButton entry={gameEntry} />);

    await waitFor(() => {
      // Le bouton affiche toujours selected=true (piloté par active maintenant)
      expect(screen.getByRole("button").props.accessibilityState.selected).toBe(true);
    });
  });

  // ─── Labels par type de cible ─────────────────────────────────────────────

  it("type game non-favori : accessibilityLabel = 'Sauvegarder'", () => {
    mockIsFavoriteReturn = false;
    renderBtn({ entry: gameEntry });
    expect(screen.getByRole("button").props.accessibilityLabel).toBe("Sauvegarder");
  });

  it("type game favori : accessibilityLabel = 'Sauvegardé'", () => {
    mockIsFavoriteReturn = true;
    renderBtn({ entry: gameEntry });
    expect(screen.getByRole("button").props.accessibilityLabel).toBe("Sauvegardé");
  });

  it("type video non-favori : accessibilityLabel = 'Ajouter à ma file'", () => {
    mockIsFavoriteReturn = false;
    renderBtn({ entry: videoEntry });
    expect(screen.getByRole("button").props.accessibilityLabel).toBe("Ajouter à ma file");
  });

  it("type video favori : accessibilityLabel = 'Dans ma file'", () => {
    mockIsFavoriteReturn = true;
    renderBtn({ entry: videoEntry });
    expect(screen.getByRole("button").props.accessibilityLabel).toBe("Dans ma file");
  });

  it("accessibilityState.selected reflète l'état favori", () => {
    mockIsFavoriteReturn = true;
    renderBtn({ entry: gameEntry });
    expect(screen.getByRole("button").props.accessibilityState.selected).toBe(true);
  });

  // ─── Variantes pill et icon ───────────────────────────────────────────────

  it("variante pill : rend un bouton avec un label texte visible", () => {
    mockIsFavoriteReturn = false;
    renderBtn({ entry: gameEntry, variant: "pill" });
    const btn = screen.getByRole("button");
    expect(btn).toBeTruthy();
    // Le label est aussi rendu comme Text enfant dans la variante pill
    expect(screen.getByText("Sauvegarder")).toBeTruthy();
  });

  it("variante icon : rend un bouton accessible SANS texte visible", () => {
    mockIsFavoriteReturn = false;
    renderBtn({ entry: gameEntry, variant: "icon" });
    const btn = screen.getByRole("button");
    // Bouton accessible (accessibilityLabel présent)
    expect(btn.props.accessibilityLabel).toBe("Sauvegarder");
    // Pas de Text enfant dans la variante icon (icône seule)
    expect(screen.queryByText("Sauvegarder")).toBeNull();
  });

  it("variante icon favori : accessibilityState.selected=true", () => {
    mockIsFavoriteReturn = true;
    renderBtn({ entry: gameEntry, variant: "icon" });
    expect(screen.getByRole("button").props.accessibilityState.selected).toBe(true);
  });
});
