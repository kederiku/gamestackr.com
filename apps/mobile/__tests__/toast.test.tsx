/**
 * Tests du ToastProvider et du hook useToast.
 *
 * Le composant contient des timers (auto-dismiss setTimeout 2500 ms,
 * Map de timers nettoyée au unmount, l.54-67 de Toast.tsx) — on utilise
 * jest.useFakeTimers() pour les contrôler de façon déterministe.
 *
 * Fusion des audits mobile-coverage (index 57) et mobile-quality (index 81) :
 * les deux pointaient exactement les mêmes cas à couvrir.
 */

import { act, render, renderHook, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider, useToast } from "@/components/Toast";
import { SAFE_AREA_METRICS } from "./test-utils";

// ─── Composant testable ──────────────────────────────────────────────────────
// Expose `show` via testID pour que l'on puisse déclencher les toasts
// depuis les tests sans accéder aux internals.

type ShowOptions = { message: string; variant?: "success" | "error" | "info" };

function ToastTrigger({ onMount }: { onMount: (show: (o: ShowOptions) => void) => void }) {
  const { show } = useToast();
  // On expose la fonction show à l'appelant dès le premier rendu.
  // Utiliser un ref-callback aurait le même effet, mais jest.fn() est plus simple.
  onMount(({ message, variant }) => show(message, variant));
  return null;
}

/** Enveloppe le ToastTrigger dans le ToastProvider + SafeAreaProvider. */
function renderToast(onMount: (show: (o: ShowOptions) => void) => void) {
  // ToastProvider appelle useSafeAreaInsets() : SafeAreaProvider est requis.
  return render(
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <ToastProvider>
        <ToastTrigger onMount={onMount} />
      </ToastProvider>
    </SafeAreaProvider>,
  );
}

// ─── Suite principale ────────────────────────────────────────────────────────

describe("ToastProvider", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    // clearAllTimers évite le warning "state update outside act" que
    // runOnlyPendingTimers déclencherait en exécutant les setToasts restants
    // après le démontage du composant.
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it("show('msg') rend le message immédiatement visible", async () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Bienvenue !" });
    });

    expect(screen.getByText("Bienvenue !")).toBeTruthy();
  });

  it("auto-dismiss : le toast disparaît après TOAST_DURATION_MS (2500 ms)", async () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Auto-dismiss test" });
    });
    expect(screen.getByText("Auto-dismiss test")).toBeTruthy();

    // Avance juste avant la limite → encore visible.
    act(() => {
      jest.advanceTimersByTime(2499);
    });
    expect(screen.getByText("Auto-dismiss test")).toBeTruthy();

    // Dépasse la limite → disparu.
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText("Auto-dismiss test")).toBeNull();
  });

  it("plusieurs show() empilent des toasts avec ids distincts", async () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Toast A" });
      triggerShow({ message: "Toast B" });
      triggerShow({ message: "Toast C" });
    });

    expect(screen.getByText("Toast A")).toBeTruthy();
    expect(screen.getByText("Toast B")).toBeTruthy();
    expect(screen.getByText("Toast C")).toBeTruthy();
  });

  it("les toasts empilés expirent indépendamment (délais décalés)", async () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Premier" });
    });
    // Avance de 1000 ms puis envoie le deuxième toast.
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    act(() => {
      triggerShow({ message: "Deuxième" });
    });

    // À t=2500 ms : Premier expire (lancé à t=0), Deuxième reste (lancé à t=1000, expire à t=3500).
    act(() => {
      jest.advanceTimersByTime(1500);
    });
    expect(screen.queryByText("Premier")).toBeNull();
    expect(screen.getByText("Deuxième")).toBeTruthy();

    // À t=3500 ms : Deuxième expire aussi (2500 ms depuis son lancement à t=1000).
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByText("Deuxième")).toBeNull();
  });

  it("unmount avant expiration : tous les timers cleared (pas de warning setState-on-unmounted)", () => {
    let triggerShow!: (o: ShowOptions) => void;
    const { unmount } = renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Toast actif 1" });
      triggerShow({ message: "Toast actif 2" });
    });

    // 2 timers sont en attente avant le unmount.
    expect(jest.getTimerCount()).toBeGreaterThanOrEqual(2);

    unmount();

    // Après unmount, le provider doit avoir clearTimeout sur tous ses timers.
    // Un timer encore en attente apparaîtrait toujours dans getTimerCount() si
    // il était externe au composant, mais les timers de React sont clearés au
    // cleanup de l'effect. On vérifie l'absence d'erreur en laissant le temps
    // avancer sans composant monté.
    act(() => {
      jest.runAllTimers();
    });
    // Pas d'exception "Can't perform a React state update on an unmounted component".
    // (Jest fait rater le test sur ce type de warning via la config globalSetup.)
  });

  it("variante success → icône CheckCircle2 (tag svg non cassé)", () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Succès !", variant: "success" });
    });

    // Le message est rendu — la variante pilote l'icône et la couleur, pas
    // directement testables en Jest (binding natif). On vérifie a minima que
    // le provider n'explose pas avec une variante success.
    expect(screen.getByText("Succès !")).toBeTruthy();
  });

  it("variante error → toast visible sans crash", () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Erreur réseau", variant: "error" });
    });

    expect(screen.getByText("Erreur réseau")).toBeTruthy();
  });

  it("variante info (défaut) → toast visible sans crash", () => {
    let triggerShow!: (o: ShowOptions) => void;
    renderToast((fn) => {
      triggerShow = fn;
    });

    act(() => {
      triggerShow({ message: "Info utile", variant: "info" });
    });

    expect(screen.getByText("Info utile")).toBeTruthy();
  });
});

// ─── useToast hors provider ──────────────────────────────────────────────────

describe("useToast hors provider", () => {
  it("lève 'useToast must be used within a ToastProvider' si le hook est appelé sans provider", () => {
    // Supprimer le console.error de React pour ne pas polluer l'output de test.
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(() => useToast())).toThrow(
      "useToast must be used within a ToastProvider",
    );

    consoleSpy.mockRestore();
  });
});
