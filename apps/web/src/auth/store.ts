/**
 * Store Zustand auth — miroir client-side du user courant.
 *
 * WHY : présent par cohérence avec mobile/, mais **largement obsolète côté web**
 *   — TanStack Query (`useMe`) est la source de vérité. Ce store n'est plus
 *   appelé par aucun composant actif. À nettoyer en phase 4 (refacto) ou à
 *   réutiliser si on ajoute un état auth purement UI (ex: menu user pré-ouvert).
 *   Conservé pour éviter un import à casser si du legacy s'en sert encore.
 */

import type { components } from "@gamestackr/api-types";
import { create } from "zustand";

type User = components["schemas"]["User"];

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  reset: () => set({ user: null }),
}));
