import { Stack } from "expo-router";

export default function AppLayout() {
  // Plus de gate auth ici : la navigation est libre, le login est optionnel.
  // L'état authenticated/unauthenticated est lu là où c'est utile (Profil),
  // pas pour empêcher l'accès aux routes.
  //
  // `slide_from_right` : transition narrative pour les écrans poussés depuis
  // les tabs (game detail, taxonomies, creators). Le root layout garde son
  // "fade" pour les transitions modales (login, onboarding).
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    />
  );
}
