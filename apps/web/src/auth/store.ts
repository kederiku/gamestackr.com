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
