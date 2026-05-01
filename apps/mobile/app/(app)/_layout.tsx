import { Stack } from "expo-router";

export default function AppLayout() {
  // Plus de gate auth ici : la navigation est libre, le login est optionnel.
  // L'état authenticated/unauthenticated est lu là où c'est utile (Profil),
  // pas pour empêcher l'accès aux routes.
  return <Stack screenOptions={{ headerShown: false }} />;
}
