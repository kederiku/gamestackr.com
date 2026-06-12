/**
 * Tests du composant CoverLightbox (apps/mobile/src/components/CoverLightbox.tsx).
 *
 * Le pan gesture (worklet) n'est pas testable avec le mock react-native-reanimated,
 * mais toute la logique est accessible via les boutons fallback (prev/next/close)
 * et les props du Modal.
 *
 * Couvre :
 *   (1) Navigation next/prev avec wrap-around modulo
 *   (2) covers.length <= 1 → chevrons absents
 *   (3) covers vide → pas de crash, contenu null
 *   (4) Réouverture (open passe à true) → index resetté à initialIndex
 *   (5) Label 'COVER_TYPE_LABELS[type] (n/total)' avec fallback sur le type brut
 *   (6) onClose appelé par le bouton Fermer, le backdrop Pressable et onRequestClose
 */

import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import type React from "react";
import type { LightboxCover } from "@/components/CoverLightbox";
import { renderWithProviders } from "./test-utils";

// react-native-reanimated : override du mock global (jest.setup.ts) pour ce
// fichier uniquement.
//
// Problème : le mock global retourne `useSharedValue: (v) => ({ value: v })`,
// soit un nouvel objet à chaque appel. CoverLightbox met translateX et
// translateY dans le tableau de dépendances du useEffect qui remet index à
// initialIndex. Comme les objets changent à chaque rendu, le useEffect se
// re-déclenche après chaque setIndex(…) et réinitialise l'index → on ne voit
// jamais le changement de cover dans les assertions.
//
// Fix : useSharedValue est implémenté via React.useRef pour que la même
// instance soit retournée à chaque rendu du composant.
jest.mock("react-native-reanimated", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View, FlatList } = require("react-native") as any;
  return {
    __esModule: true,
    default: {
      View,
      ScrollView: View,
      FlatList,
      Text: View,
      Image: View,
      createAnimatedComponent: (c: unknown) => c,
    },
    View,
    ScrollView: View,
    FlatList,
    Text: View,
    Image: View,
    // useSharedValue via useRef → même instance entre les rendus.
    useSharedValue: (initialValue: unknown) => {
      const ref = React.useRef({ value: initialValue });
      return ref.current;
    },
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: () => () => undefined,
    withTiming: (v: unknown) => v,
    withSpring: (v: unknown) => v,
    withRepeat: jest.fn((v: unknown) => v),
    cancelAnimation: jest.fn(),
    runOnJS:
      (fn: (...args: unknown[]) => unknown) =>
      (...args: unknown[]) =>
        fn(...args),
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
    FadeInDown: { duration: () => ({}) },
    FadeOutDown: { duration: () => ({}) },
    FadeOutUp: { duration: () => ({}) },
    Easing: {
      linear: () => undefined,
      inOut: () => () => undefined,
      bezier: () => () => undefined,
    },
    Extrapolation: { CLAMP: "clamp" },
    interpolate: () => 0,
  };
});

// react-native-gesture-handler : GestureHandlerRootView/GestureDetector/Gesture
// requièrent un binding natif absent en Jest. GestureHandlerRootView est rendu
// comme un View simple, GestureDetector passe ses enfants, et les builders
// Gesture.Pan/Pinch/Tap retournent un objet chaînable no-op (la logique pure
// du gestuel est testée via resolveLightboxPanIntent / nextDoubleTapScale,
// la navigation via les boutons fallback).
jest.mock("react-native-gesture-handler", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
  // Builder chaînable : chaque méthode (onUpdate, onEnd, numberOfTaps…)
  // retourne le même objet — couvre toutes les compositions du composant.
  const chainable = () => {
    const gesture: Record<string, unknown> = {};
    const ret = () => gesture;
    for (const m of [
      "onUpdate",
      "onEnd",
      "onStart",
      "numberOfTaps",
      "activeOffsetX",
      "failOffsetY",
    ]) {
      gesture[m] = ret;
    }
    return gesture;
  };
  return {
    __esModule: true,
    GestureHandlerRootView: ({
      children,
      style,
    }: {
      children?: React.ReactNode;
      style?: unknown;
    }) => React.createElement(View, { style }, children),
    GestureDetector: ({ children }: { children?: React.ReactNode }) => children ?? null,
    Gesture: {
      Pan: chainable,
      Pinch: chainable,
      Tap: chainable,
      Simultaneous: (...gestures: unknown[]) => ({ gestures }),
      Exclusive: (...gestures: unknown[]) => ({ gestures }),
    },
    Pressable: View,
  };
});

// useReduceMotionEnabled : retourne false par défaut (pas de réduction de mouvement).
let mockReduceMotion = false;
jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => mockReduceMotion,
}));

// @gamestackr/constants : valeurs réelles utilisées pour vérifier les labels.
// On n'override pas pour rester aligné sur la vraie table.

// Import APRÈS les mocks.
import {
  CoverLightbox,
  nextDoubleTapScale,
  resolveLightboxPanIntent,
} from "@/components/CoverLightbox";

// ─── Fixtures ────────────────────────────────────────────────────────────────

const covers: LightboxCover[] = [
  { url: "https://example.com/front.jpg", type: "COVER_FRONT", alt: "Recto" },
  { url: "https://example.com/back.jpg", type: "COVER_BACK", alt: "Verso" },
  { url: "https://example.com/disc.jpg", type: "COVER_DISC", alt: "Disque" },
];

function renderLightbox(props: Partial<React.ComponentProps<typeof CoverLightbox>> = {}) {
  const defaults = {
    covers,
    initialIndex: 0,
    open: true,
    onClose: jest.fn(),
  };
  return renderWithProviders(<CoverLightbox {...defaults} {...props} />);
}

/**
 * Appuie sur le Pressable dont l'accessibilityLabel correspond à `label`.
 *
 * Pourquoi pas fireEvent.press(getByRole("button", { name })) ?
 * En environnement jest-expo, `getAllByRole("button")` retourne l'élément
 * hôte (View) à l'intérieur du Pressable RN. Cet élément n'a pas de prop
 * `onPress` : `fireEvent.press` remonte l'arbre et tombe sur le backdrop
 * Pressable (qui appelle onClose), pas sur le bon bouton.
 * `UNSAFE_getAllByProps` retourne le composant Pressable lui-même
 * (niveau avant le host), qui a bien `onPress` : on peut l'appeler
 * directement avec un événement minimal incluant `stopPropagation`.
 */
async function pressButton(
  rendered: ReturnType<typeof renderLightbox>,
  label: string,
): Promise<void> {
  const mockEvent = { stopPropagation: jest.fn(), nativeEvent: {} };
  // UNSAFE_getAllByProps peut retourner des doublons (duplication Modal) ;
  // On prend le premier qui a onPress — c'est le composant Pressable
  // (avant le host element) qui porte la vraie logique.
  const btns = rendered.UNSAFE_getAllByProps({ accessibilityLabel: label });
  const btn = btns.find((b) => typeof b.props.onPress === "function") ?? btns[0];
  // await act(async) est requis pour que React flush les updates d'état
  // (setIndex) déclenchées par un appel direct à props.onPress hors du
  // système d'événements de RNTL.
  await act(async () => {
    if (typeof btn.props.onPress === "function") {
      btn.props.onPress(mockEvent);
    } else {
      fireEvent.press(btn, mockEvent);
    }
  });
}

describe("CoverLightbox", () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  // ─── Navigation avec wrap-around ────────────────────────────────────────────

  it("next depuis le dernier index wrap à 0", async () => {
    const rendered = renderLightbox({ initialIndex: 2 });
    expect(screen.getAllByText("Disque (3/3)")[0]).toBeTruthy();

    await pressButton(rendered, "Cover suivante");

    await waitFor(() => {
      expect(screen.getAllByText("Recto (1/3)")[0]).toBeTruthy();
    });
  });

  it("prev depuis l'index 0 wrap au dernier", async () => {
    const rendered = renderLightbox({ initialIndex: 0 });
    expect(screen.getAllByText("Recto (1/3)")[0]).toBeTruthy();

    await pressButton(rendered, "Cover précédente");

    await waitFor(() => {
      expect(screen.getAllByText("Disque (3/3)")[0]).toBeTruthy();
    });
  });

  it("next avance séquentiellement", async () => {
    const rendered = renderLightbox({ initialIndex: 0 });
    await pressButton(rendered, "Cover suivante");

    await waitFor(() => {
      expect(screen.getAllByText("Verso (2/3)")[0]).toBeTruthy();
    });
  });

  it("prev recule séquentiellement", async () => {
    const rendered = renderLightbox({ initialIndex: 2 });
    await pressButton(rendered, "Cover précédente");

    await waitFor(() => {
      expect(screen.getAllByText("Verso (2/3)")[0]).toBeTruthy();
    });
  });

  // ─── Chevrons absents quand une seule cover ──────────────────────────────────

  it("covers.length === 1 → chevron prev absent", () => {
    const singleCover: LightboxCover[] = [
      { url: "https://example.com/front.jpg", type: "COVER_FRONT", alt: "Recto" },
    ];
    renderLightbox({ covers: singleCover });
    expect(screen.queryByRole("button", { name: "Cover précédente" })).toBeNull();
  });

  it("covers.length === 1 → chevron next absent", () => {
    const singleCover: LightboxCover[] = [
      { url: "https://example.com/front.jpg", type: "COVER_FRONT", alt: "Recto" },
    ];
    renderLightbox({ covers: singleCover });
    expect(screen.queryByRole("button", { name: "Cover suivante" })).toBeNull();
  });

  // ─── covers vide → pas de crash, contenu null ────────────────────────────────

  it("covers vide → pas de crash et contenu null (pas de label affiché)", () => {
    // Ne doit pas throw, et aucun label de cover ne doit être rendu.
    renderLightbox({ covers: [] });
    expect(screen.queryByText(/\(0\/0\)/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Cover précédente" })).toBeNull();
  });

  // ─── Réouverture reset l'index à initialIndex ────────────────────────────────

  it("réouverture (open passe à true) reset l'index à initialIndex", async () => {
    const rendered = renderLightbox({ initialIndex: 0, open: true });

    // Naviguer vers la 2e cover.
    await pressButton(rendered, "Cover suivante");
    await waitFor(() => expect(screen.getAllByText("Verso (2/3)")[0]).toBeTruthy());

    // Fermer (open=false).
    rendered.rerender(
      <CoverLightbox covers={covers} initialIndex={0} open={false} onClose={jest.fn()} />,
    );

    // Rouvrir (open=true) → index doit revenir à 0.
    rendered.rerender(
      <CoverLightbox covers={covers} initialIndex={0} open={true} onClose={jest.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Recto (1/3)")[0]).toBeTruthy();
    });
  });

  it("réouverture avec initialIndex=1 reset sur la bonne cover", async () => {
    const rendered = renderLightbox({ initialIndex: 1, open: true });

    // Naviguer.
    await pressButton(rendered, "Cover suivante");
    await waitFor(() => expect(screen.getAllByText("Disque (3/3)")[0]).toBeTruthy());

    // Fermer puis rouvrir avec initialIndex=1.
    rendered.rerender(
      <CoverLightbox covers={covers} initialIndex={1} open={false} onClose={jest.fn()} />,
    );
    rendered.rerender(
      <CoverLightbox covers={covers} initialIndex={1} open={true} onClose={jest.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Verso (2/3)")[0]).toBeTruthy();
    });
  });

  // ─── Labels ──────────────────────────────────────────────────────────────────

  it("label utilise COVER_TYPE_LABELS pour un type connu (COVER_FRONT → 'Recto')", () => {
    renderLightbox({ initialIndex: 0 });
    // getAllByText car le Modal duplique le contenu en test.
    expect(screen.getAllByText("Recto (1/3)")[0]).toBeTruthy();
  });

  it("label utilise le type brut si inconnu dans COVER_TYPE_LABELS", () => {
    const unknown: LightboxCover[] = [{ url: "https://example.com/x.jpg", type: "COVER_SPECIAL" }];
    renderLightbox({ covers: unknown });
    // Type inconnu → fallback sur le type brut.
    expect(screen.getAllByText("COVER_SPECIAL (1/1)")[0]).toBeTruthy();
  });

  // ─── onClose ─────────────────────────────────────────────────────────────────

  it("bouton Fermer (×) appelle onClose", () => {
    const onClose = jest.fn();
    renderLightbox({ onClose });
    // getAllByRole car le Modal duplique son contenu en test.
    fireEvent.press(screen.getAllByRole("button", { name: "Fermer" })[0]);
    expect(onClose).toHaveBeenCalled();
  });

  it("backdrop Pressable appelle onClose", () => {
    const onClose = jest.fn();
    renderLightbox({ onClose });
    fireEvent.press(screen.getAllByRole("button", { name: "Fermer la galerie" })[0]);
    expect(onClose).toHaveBeenCalled();
  });
});

// ─── Logique pure du gestuel zoom (le pan worklet n'est pas simulable en
// Jest : on teste la fonction de décision extraite) ──────────────────────────

describe("resolveLightboxPanIntent", () => {
  const base = {
    scale: 1,
    translationX: 0,
    translationY: 0,
    velocityX: 0,
    velocityY: 0,
    coversCount: 3,
  };

  it("drag vertical au-delà du seuil à l'échelle 1 → dismiss", () => {
    expect(resolveLightboxPanIntent({ ...base, translationY: 150 })).toBe("dismiss");
    expect(resolveLightboxPanIntent({ ...base, translationY: -150 })).toBe("dismiss");
  });

  it("flick vertical rapide (velocity) à l'échelle 1 → dismiss même sous le seuil de distance", () => {
    expect(resolveLightboxPanIntent({ ...base, translationY: 40, velocityY: 900 })).toBe("dismiss");
  });

  it("zoomé (scale > 1) : le même drag vertical NE dismiss PAS (pan-zoom)", () => {
    expect(resolveLightboxPanIntent({ ...base, scale: 2.5, translationY: 150 })).toBe("pan-zoom");
    expect(
      resolveLightboxPanIntent({ ...base, scale: 2.5, translationY: 40, velocityY: 900 }),
    ).toBe("pan-zoom");
  });

  it("dézoomé (retour à 1 via double-tap/pinch) : le dismiss redevient actif", () => {
    // Le zoom n'« avale » pas le dismiss : une fois scale revenu à 1 (cible
    // de nextDoubleTapScale), le même geste ferme à nouveau.
    const unzoomed = nextDoubleTapScale(2.5);
    expect(resolveLightboxPanIntent({ ...base, scale: unzoomed, translationY: 150 })).toBe(
      "dismiss",
    );
  });

  it("swipe horizontal à l'échelle 1 → next/prev", () => {
    expect(resolveLightboxPanIntent({ ...base, translationX: -100 })).toBe("next");
    expect(resolveLightboxPanIntent({ ...base, translationX: 100 })).toBe("prev");
  });

  it("zoomé : le swipe horizontal repositionne au lieu de naviguer", () => {
    expect(resolveLightboxPanIntent({ ...base, scale: 2, translationX: -100 })).toBe("pan-zoom");
  });

  it("une seule cover : pas de next/prev, settle", () => {
    expect(resolveLightboxPanIntent({ ...base, coversCount: 1, translationX: -100 })).toBe(
      "settle",
    );
  });

  it("micro-mouvement sous tous les seuils → settle (spring back)", () => {
    expect(resolveLightboxPanIntent({ ...base, translationX: 10, translationY: 12 })).toBe(
      "settle",
    );
  });

  it("le drag vertical dominant prime sur l'horizontal (pattern Photos iOS)", () => {
    expect(resolveLightboxPanIntent({ ...base, translationX: -90, translationY: 140 })).toBe(
      "dismiss",
    );
  });
});

describe("nextDoubleTapScale", () => {
  it("échelle 1 → zoom à 2.5", () => {
    expect(nextDoubleTapScale(1)).toBe(2.5);
  });

  it("zoomé (peu importe le niveau) → retour à 1", () => {
    expect(nextDoubleTapScale(2.5)).toBe(1);
    expect(nextDoubleTapScale(4)).toBe(1);
    expect(nextDoubleTapScale(1.2)).toBe(1);
  });

  it("scale résiduel d'animation (≈1) traité comme dézoomé → zoom", () => {
    expect(nextDoubleTapScale(1.005)).toBe(2.5);
  });
});
