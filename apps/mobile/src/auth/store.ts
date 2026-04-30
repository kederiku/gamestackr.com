import type { components } from "@gamestackr/api-types";
import { create } from "zustand";
import { clearTokens, getAccessToken, setTokens } from "./storage";

type User = components["schemas"]["User"];

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  user: User | null;
  hydrate: () => Promise<void>;
  setSession: (access: string, refresh: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: "loading",
  user: null,
  hydrate: async () => {
    const token = await getAccessToken();
    set({ status: token ? "authenticated" : "unauthenticated" });
  },
  setSession: async (access, refresh, user) => {
    await setTokens(access, refresh);
    set({ status: "authenticated", user });
  },
  setUser: (user) => set({ user }),
  logout: async () => {
    await clearTokens();
    set({ status: "unauthenticated", user: null });
  },
}));
