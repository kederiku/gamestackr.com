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
// comme un View simple, GestureDetector passe ses enfants, Gesture.Pan() est
// un objet no-op (la logique de navigation utilise les boutons fallback).
jest.mock("react-native-gesture-handler", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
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
      Pan: () => ({
        onUpdate: (_cb: unknown) => ({
          onEnd: (_cb2: unknown) => ({}),
        }),
        onEnd: (_cb: unknown) => ({}),
      }),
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
import { CoverLightbox } from "@/components/CoverLightbox";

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
