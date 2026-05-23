/** Tests du wrapper SecureStore (apps/mobile/src/auth/storage.ts) + du
 *  store Zustand auth (apps/mobile/src/auth/store.ts).
 *
 *  Le mock SecureStore vit dans jest.setup.ts : un Map en mémoire qui
 *  remplace expo-secure-store. On la pilote depuis les tests via les
 *  fonctions importées (les tests ne touchent pas au mock directement). */

import * as SecureStore from "expo-secure-store";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setTokens,
} from "@/auth/storage";
import { useAuthStore } from "@/auth/store";

// Helper : remet le mock SecureStore à zéro entre tests pour éviter les
// fuites d'état (chaque test doit voir un storage vierge).
const mockedSecureStore = SecureStore as jest.Mocked<typeof SecureStore>;
function resetSecureStore() {
  const map = new Map<string, string>();
  mockedSecureStore.getItemAsync.mockImplementation(async (k: string) => map.get(k) ?? null);
  mockedSecureStore.setItemAsync.mockImplementation(async (k: string, v: string) => {
    map.set(k, v);
  });
  mockedSecureStore.deleteItemAsync.mockImplementation(async (k: string) => {
    map.delete(k);
  });
}

beforeEach(() => {
  resetSecureStore();
});

describe("auth/storage", () => {
  it("setTokens stocke access + refresh, getters les retrouvent", async () => {
    expect(await getAccessToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();

    await setTokens("access-1", "refresh-1");
    expect(await getAccessToken()).toBe("access-1");
    expect(await getRefreshToken()).toBe("refresh-1");
  });

  it("setAccessToken met à jour l'access sans toucher au refresh", async () => {
    await setTokens("a1", "r1");
    await setAccessToken("a2");
    expect(await getAccessToken()).toBe("a2");
    expect(await getRefreshToken()).toBe("r1");
  });

  it("clearTokens supprime les deux tokens", async () => {
    await setTokens("a", "r");
    await clearTokens();
    expect(await getAccessToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });
});

describe("auth/store", () => {
  beforeEach(() => {
    // Reset store entre tests : Zustand garde l'état entre describe blocks.
    useAuthStore.setState({
      status: "loading",
      user: null,
      sessionExpired: false,
    });
  });

  it("hydrate passe à 'authenticated' si un access token existe", async () => {
    await setTokens("access", "refresh");
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().status).toBe("authenticated");
  });

  it("hydrate passe à 'unauthenticated' sans token", async () => {
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
  });

  it("setSession stocke les tokens et marque authenticated", async () => {
    const fakeUser = { id: 1, username: "alice", email: "a@b.c", is_staff: false };
    // biome-ignore lint/suspicious/noExplicitAny: minimal user shape
    await useAuthStore.getState().setSession("a", "r", fakeUser as any);
    expect(await getAccessToken()).toBe("a");
    expect(await getRefreshToken()).toBe("r");
    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useAuthStore.getState().user?.username).toBe("alice");
  });

  it("logout clear les tokens et passe à unauthenticated", async () => {
    await setTokens("a", "r");
    useAuthStore.setState({ status: "authenticated" });
    await useAuthStore.getState().logout();
    expect(await getAccessToken()).toBeNull();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("markSessionExpired clear les tokens, status=unauth, sessionExpired=true", async () => {
    await setTokens("a", "r");
    useAuthStore.setState({ status: "authenticated" });
    await useAuthStore.getState().markSessionExpired();
    expect(await getAccessToken()).toBeNull();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().sessionExpired).toBe(true);
  });

  it("clearSessionExpired remet le flag à false (sans toucher aux tokens)", async () => {
    useAuthStore.setState({ sessionExpired: true });
    useAuthStore.getState().clearSessionExpired();
    expect(useAuthStore.getState().sessionExpired).toBe(false);
  });
});
