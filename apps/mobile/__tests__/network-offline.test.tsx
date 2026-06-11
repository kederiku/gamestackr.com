/**
 * Tests du module network (apps/mobile/src/lib/network.ts) et du composant
 * OfflineBanner (apps/mobile/src/components/OfflineBanner.tsx).
 *
 * setupOnlineManager :
 *   (1) isInternetReachable=null + isConnected=true → online
 *   (2) isInternetReachable=null + isConnected=null → online (optimiste)
 *   (3) isInternetReachable=false + isConnected=true → offline
 *   (4) isInternetReachable=false + isConnected=false → offline
 *
 * OfflineBanner :
 *   (5) NetInfo émet un état offline → banner "Hors ligne" rendu avec
 *       accessibilityLiveRegion="polite"
 *   (6) retour online → banner disparaît
 *   (7) unmount → unsubscribe appelé (pas de fuite de listener)
 *
 * Note : on ne mocke PAS react-native-safe-area-context ici — renderWithProviders
 * (test-utils.tsx) enveloppe déjà dans un SafeAreaProvider avec initialMetrics,
 * ce qui suffit pour useSafeAreaInsets() utilisé par OfflineBanner. Mocker le
 * module entier casserait le SafeAreaProvider de test-utils.
 */

import type { NetInfoState } from "@react-native-community/netinfo";
import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react-native";
import { OfflineBanner } from "@/components/OfflineBanner";
import { setupOnlineManager } from "@/lib/network";
import { renderWithProviders } from "./test-utils";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Construit un état NetInfo minimal. */
function makeNetInfoState(
  isInternetReachable: boolean | null,
  isConnected: boolean | null,
): NetInfoState {
  return {
    type: "wifi",
    isConnected,
    isInternetReachable,
    details: null,
  } as unknown as NetInfoState;
}

// ─── Tests setupOnlineManager ─────────────────────────────────────────────────

describe("setupOnlineManager", () => {
  let netInfoListener: ((state: NetInfoState) => void) | null = null;
  const mockUnsubscribe = jest.fn();

  beforeEach(() => {
    netInfoListener = null;
    mockUnsubscribe.mockReset();

    // Surcharger addEventListener pour capturer le callback passé par
    // setupOnlineManager. Permet de l'invoquer manuellement dans les tests.
    (NetInfo.addEventListener as jest.Mock).mockImplementation(
      (cb: (state: NetInfoState) => void) => {
        netInfoListener = cb;
        return mockUnsubscribe;
      },
    );
  });

  afterEach(() => {
    // Restaurer le mock global (jest.setup.ts) après chaque test.
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => () => undefined);
  });

  function emitNetInfo(state: NetInfoState) {
    if (!netInfoListener) throw new Error("setupOnlineManager n'a pas été appelé avant emit");
    netInfoListener(state);
  }

  it("(1) isInternetReachable=null + isConnected=true → online", () => {
    setupOnlineManager();
    emitNetInfo(makeNetInfoState(null, true));
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("(2) isInternetReachable=null + isConnected=null → online (défaut optimiste)", () => {
    setupOnlineManager();
    emitNetInfo(makeNetInfoState(null, null));
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("(3) isInternetReachable=false + isConnected=true → offline", () => {
    setupOnlineManager();
    emitNetInfo(makeNetInfoState(false, true));
    expect(onlineManager.isOnline()).toBe(false);
  });

  it("(4) isInternetReachable=false + isConnected=false → offline", () => {
    setupOnlineManager();
    emitNetInfo(makeNetInfoState(false, false));
    expect(onlineManager.isOnline()).toBe(false);
  });
});

// ─── Tests OfflineBanner ──────────────────────────────────────────────────────

describe("OfflineBanner", () => {
  let netInfoListener: ((state: NetInfoState) => void) | null = null;
  let capturedUnsubscribe: jest.Mock;

  beforeEach(() => {
    netInfoListener = null;
    capturedUnsubscribe = jest.fn();

    (NetInfo.addEventListener as jest.Mock).mockImplementation(
      (cb: (state: NetInfoState) => void) => {
        netInfoListener = cb;
        return capturedUnsubscribe;
      },
    );
  });

  afterEach(() => {
    // Restaurer le mock global (jest.setup.ts).
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => () => undefined);
  });

  function emitNetInfo(state: NetInfoState) {
    if (!netInfoListener) {
      throw new Error("OfflineBanner n'a pas été monté ou addEventListener non appelé");
    }
    netInfoListener(state);
  }

  // ─── (5) État offline → banner affiché, puis retour online → disparaît ────
  // Tests (5) et (6) regroupés dans un seul test pour éviter les artefacts
  // inter-tests liés au cycle mount/cleanup/mount de React 18 dev mode.

  it("(5+6) offline → 'Hors ligne' affiché ; online → banner disparaît", async () => {
    renderWithProviders(<OfflineBanner />);

    // Au mount, le banner n'est pas affiché (offline=false par défaut).
    expect(screen.queryByText("Hors ligne")).toBeNull();

    // NetInfo émet un état offline — act() assure que React traite le setState.
    await act(async () => {
      emitNetInfo(makeNetInfoState(false, false));
    });

    await waitFor(() => {
      expect(screen.getByText("Hors ligne")).toBeTruthy();
    });

    // Le conteneur Animated.View porte accessibilityLabel="Hors ligne — données en cache".
    expect(screen.getByLabelText("Hors ligne — données en cache")).toBeTruthy();

    // Retour online → banner disparaît.
    await act(async () => {
      emitNetInfo(makeNetInfoState(true, true));
    });
    await waitFor(() => {
      expect(screen.queryByText("Hors ligne")).toBeNull();
    });
  });

  // ─── (7) Unmount → unsubscribe appelé ────────────────────────────────────

  it("(7) unmount → unsubscribe appelé (pas de fuite de listener)", () => {
    const { unmount } = renderWithProviders(<OfflineBanner />);

    expect(capturedUnsubscribe).not.toHaveBeenCalled();
    unmount();
    // React 18 dev mode peut exécuter le cycle mount→cleanup→mount deux fois
    // (StrictMode behaviour), ce qui produit un 2e appel de cleanup au unmount.
    // On vérifie que l'unsubscribe a bien été appelé (au moins une fois).
    expect(capturedUnsubscribe).toHaveBeenCalled();
  });
});
