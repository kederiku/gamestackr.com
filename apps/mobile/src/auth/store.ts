import type { components } from "@gamestackr/api-types";
import { create } from "zustand";
import { clearTokens, getAccessToken, setTokens } from "./storage";

type User = components["schemas"]["User"];

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  user: User | null;
  /**
   * Vrai pendant un court instant après qu'un refresh token a été rejeté.
   * Lu par <SessionExpiredToast /> dans le root layout pour afficher un
   * toast info, puis remis à false. Ne déclenche aucune navigation —
   * l'utilisateur continue en mode anonyme.
   */
  sessionExpired: boolean;
  hydrate: () => Promise<void>;
  setSession: (access: string, refresh: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
  markSessionExpired: () => Promise<void>;
  clearSessionExpired: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: "loading",
  user: null,
  sessionExpired: false,
  hydrate: async () => {
    const token = await getAccessToken();
    set({ status: token ? "authenticated" : "unauthenticated" });
  },
  setSession: async (access, refresh, user) => {
    await setTokens(access, refresh);
    set({ status: "authenticated", user, sessionExpired: false });
  },
  setUser: (user) => set({ user }),
  logout: async () => {
    await clearTokens();
    set({ status: "unauthenticated", user: null });
  },
  markSessionExpired: async () => {
    await clearTokens();
    set({ status: "unauthenticated", user: null, sessionExpired: true });
  },
  clearSessionExpired: () => set({ sessionExpired: false }),
}));
