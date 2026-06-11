import "@testing-library/jest-native/extend-expect";

// L'env (apps/mobile/src/lib/env.ts) throw au boot si EXPO_PUBLIC_API_URL
// est absent. En tests, on n'utilise pas une vraie API : on stub fetch.
// Une URL bidon suffit pour franchir la validation au load des modules.
process.env.EXPO_PUBLIC_API_URL ??= "http://localhost:8000";

// ─── expo-secure-store : mock STATEFUL ──────────────────────────────────────
// Le mock officiel est stateless (getItemAsync → null, setItemAsync → no-op),
// ce qui force chaque test à dupliquer une Map locale pour simuler le
// comportement set-puis-get. On centralise ici un stockage en mémoire réel
// qui se comporte comme le vrai SecureStore.
//
// La Map est stockée sur globalThis AVANT la déclaration jest.mock : la factory
// de jest.mock ne peut pas accéder à des variables locales (restriction Babel),
// mais globalThis fait partie des objets autorisés dans les factories.
//
// Pattern calqué sur @react-native-async-storage (déjà stateful + resetable).
(globalThis as Record<string, unknown>).__secureStoreMap = new Map<string, string>();

// Alias local pour rendre le code lisible hors de la factory.
const _store = () =>
  (globalThis as Record<string, unknown>).__secureStoreMap as Map<string, string>;

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (k: string) => {
    const map = (globalThis as Record<string, unknown>).__secureStoreMap as Map<string, string>;
    return map.get(k) ?? null;
  }),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    const map = (globalThis as Record<string, unknown>).__secureStoreMap as Map<string, string>;
    map.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    const map = (globalThis as Record<string, unknown>).__secureStoreMap as Map<string, string>;
    map.delete(k);
  }),
}));

// Reset automatique entre chaque test pour garantir l'isolation.
beforeEach(() => {
  _store().clear();
});

jest.mock(
  "@react-native-async-storage/async-storage",
  () =>
    // biome-ignore lint/suspicious/noExplicitAny: jest mock factory
    require("@react-native-async-storage/async-storage/jest/async-storage-mock") as any,
);

// Reanimated v4 est build sur react-native-worklets qui requiert un binding
// natif inexistant en Jest. On mocke Animated avec un stub léger : la View
// classique pour le composant Animated.View, plus quelques helpers no-op
// utilisés par nos composants. Suffisant pour valider la logique des
// composants qui importent Animated sans dépendre du rendu animé.
jest.mock("react-native-reanimated", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const View = require("react-native").View as any;
  // FlatList réel : `Animated.FlatList` doit rendre data/renderItem (les
  // écrans listes en dépendent), un simple View ne suffirait pas.
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const FlatList = require("react-native").FlatList as any;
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
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: () => () => undefined,
    withTiming: (v: unknown) => v,
    withSpring: (v: unknown) => v,
    // jest.fn pour que les tests puissent espionner le démarrage/annulation
    // de la boucle (Skeleton shimmer + reduce-motion).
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

// Haptics : Expo throw en environnement Jest (pas de bridge natif). No-op.
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

// react-native-youtube-iframe : s'appuie sur react-native-webview (binding
// natif absent en Jest). Mock = composant forwardRef inerte qui expose un
// player stubbé (`getCurrentTime`/`getDuration` resolvent 0, `seekTo` no-op) →
// les écrans qui montent <VideoEmbed> ne crashent pas et `useVideoTracking`
// peut être piloté en test via les callbacks `onChangeState`/`onReady`.
jest.mock("react-native-youtube-iframe", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
  const YoutubeIframe = React.forwardRef((_props: unknown, ref: unknown) => {
    React.useImperativeHandle(ref, () => ({
      getCurrentTime: jest.fn().mockResolvedValue(0),
      getDuration: jest.fn().mockResolvedValue(0),
      seekTo: jest.fn(),
    }));
    return React.createElement(View, { testID: "youtube-iframe" });
  });
  return { __esModule: true, default: YoutubeIframe };
});

// expo-blur : BlurView utilise un binding natif (NativeBlurView) inexistant en
// Jest. Mock = View simple transparent qui rend ses enfants — suffisant pour
// valider la logique des écrans auth qui l'utilisent comme surface décorative.
jest.mock("expo-blur", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  return {
    __esModule: true,
    BlurView: React.forwardRef(
      (
        { children, style }: { children?: React.ReactNode; style?: unknown },
        ref: React.Ref<unknown>,
      ) => React.createElement(View, { ref, style, testID: "blur-view" }, children),
    ),
  };
});

// NetInfo : module natif. addEventListener retourne un unsubscribe no-op pour
// que setupOnlineManager() et OfflineBanner ne crashent pas au mount Jest.
jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(() => () => undefined),
    fetch: jest.fn().mockResolvedValue({ isConnected: true, isInternetReachable: true }),
  },
  addEventListener: jest.fn(() => () => undefined),
  fetch: jest.fn().mockResolvedValue({ isConnected: true, isInternetReachable: true }),
}));

// ─── expo-router : mock partagé avec spies réutilisables ────────────────────
// useRouter() retourne un objet mockRouter unique dont les spies (push,
// replace, back, canGoBack) sont accessibles depuis test-utils.tsx.
// Les tests qui ont besoin d'un useLocalSearchParams ou useSegments
// spécifique surchargent jest.mock('expo-router', ...) localement — le mock
// local écrase ce mock global pour le fichier concerné.
// Les spies sont exposés sur globalThis pour que test-utils.tsx puisse les
// ré-exporter sans dépendance circulaire.
const _routerPush = jest.fn();
const _routerReplace = jest.fn();
const _routerBack = jest.fn();
const _routerCanGoBack = jest.fn(() => false);

(globalThis as Record<string, unknown>).__mockRouter = {
  push: _routerPush,
  replace: _routerReplace,
  back: _routerBack,
  canGoBack: _routerCanGoBack,
};

// Reset automatique : les spies sont remis à zéro entre chaque test.
beforeEach(() => {
  _routerPush.mockReset();
  _routerReplace.mockReset();
  _routerBack.mockReset();
  _routerCanGoBack.mockReset();
  _routerCanGoBack.mockReturnValue(false);
});

jest.mock("expo-router", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { Text } = require("react-native") as any;
  return {
    __esModule: true,
    // useRouter : retourne les spies globaux. Les tests qui veulent asserter
    // sur push/replace importent mockRouter depuis test-utils.
    useRouter: () => (globalThis as Record<string, unknown>).__mockRouter,
    // Redirect : composant de redirection côté test — rend un Text marqueur
    // pour que les tests puissent asserter le href cible.
    Redirect: ({ href }: { href: string }) =>
      React.createElement(Text, { testID: `redirect-${href}` }, `Redirect:${href}`),
    // Link : rend ses enfants directement (pas de navigation réelle en test).
    Link: ({ children }: { children?: React.ReactNode }) => children ?? null,
    // Hooks sans valeur par défaut : les tests qui en ont besoin surcharge
    // jest.mock('expo-router') localement.
    useLocalSearchParams: jest.fn(() => ({})),
    useSegments: jest.fn(() => [] as string[]),
    useFocusEffect: jest.fn(),
    usePathname: jest.fn(() => "/"),
  };
});

// ─── expo-image : mock partagé ───────────────────────────────────────────────
// Image → View passthrough qui propage les props (testID, accessibilityLabel,
// style) pour que les tests puissent inspecter le composant.
// prefetch → jest.fn() espionnable (utilisé par carousel-prefetch.test.tsx).
// Les tests qui ont besoin d'un comportement plus précis surchargent localement.
jest.mock("expo-image", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const React = require("react") as any;
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
  const ImageMock = (props: Record<string, unknown>) =>
    React.createElement(View, { testID: "expo-image", ...props });
  ImageMock.prefetch = jest.fn();
  return { __esModule: true, Image: ImageMock };
});

// ─── expo-web-browser : mock partagé ─────────────────────────────────────────
// openBrowserAsync → jest.fn() espionnable.
jest.mock("expo-web-browser", () => ({
  __esModule: true,
  openBrowserAsync: jest.fn(),
}));

// ─── expo-constants : mock partagé ───────────────────────────────────────────
// expoConfig.version retourne une valeur sentinelle lisible.
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "0.0.0-test" } },
}));
