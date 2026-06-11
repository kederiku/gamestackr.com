import "@testing-library/jest-native/extend-expect";

// L'env (apps/mobile/src/lib/env.ts) throw au boot si EXPO_PUBLIC_API_URL
// est absent. En tests, on n'utilise pas une vraie API : on stub fetch.
// Une URL bidon suffit pour franchir la validation au load des modules.
process.env.EXPO_PUBLIC_API_URL ??= "http://localhost:8000";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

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
