import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { server } from "./msw/server";

// JSDOM ne fournit pas IntersectionObserver. Stub minimal pour que les
// composants utilisant `useInfiniteScroll` ne crashent pas dans les tests.
class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
  root = null;
  rootMargin = "";
  thresholds = [];
}
Object.defineProperty(globalThis, "IntersectionObserver", {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

// JSDOM ne fournit pas non plus ResizeObserver. Utilisé par GameHero pour
// détecter si la description est clampée (scrollHeight > clientHeight).
class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
Object.defineProperty(globalThis, "ResizeObserver", {
  writable: true,
  configurable: true,
  value: MockResizeObserver,
});

// JSDOM expose un objet `localStorage` mais pas toujours avec ses méthodes
// au moment où les modules globaux se chargent (recently-viewed, recent
// searches, view-mode preferences, etc. lisent localStorage à l'import).
// Stub explicite en Map en mémoire — plus prévisible et préservé entre tests.
class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
  removeItem(key: string) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
  key(i: number) {
    return [...this.store.keys()][i] ?? null;
  }
  get length() {
    return this.store.size;
  }
}
Object.defineProperty(globalThis, "localStorage", {
  writable: true,
  configurable: true,
  value: new MemoryStorage(),
});

// matchMedia : utilisé par certains composants pour détecter
// `prefers-reduced-motion` (framer-motion useReducedMotion).
// Stub simple qui retourne false (motion activée dans les tests).
Object.defineProperty(globalThis, "matchMedia", {
  writable: true,
  configurable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Filtre l'unhandled rejection connue entre react-router 7 + jsdom + undici.
// Quand un test trigger un `navigate()` réel, react-router crée une Request
// avec un AbortSignal node:undici qui n'est pas reconnu comme `instanceof
// AbortSignal` côté webidl global → TypeError. La navigation memory router
// fonctionne, mais Vitest exit 1 sur l'unhandled rejection. On suppress
// uniquement cette erreur SPÉCIFIQUE (TypeError contenant "AbortSignal").
// Les autres rejections ne sont pas re-throw (Vitest a son propre listener).
process.on("unhandledRejection", (reason: unknown) => {
  if (
    reason instanceof TypeError &&
    typeof reason.message === "string" &&
    reason.message.includes("AbortSignal")
  ) {
    return;
  }
  // Pour les autres rejections : pas d'action (Vitest les attrape en
  // parallèle via son propre handler). Surtout ne pas re-throw ici sinon
  // ça crash Vitest et tous les tests qui suivent.
});

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  // Reset de l'état global modifié par les modales (useScrollLock) : garantit
  // que chaque test démarre avec un body « scrollable », sinon une modale d'un
  // test précédent mal nettoyée polluait `body.style.overflow` et faisait
  // échouer aléatoirement les assertions scroll-lock des autres (flaky).
  // Garde `typeof document` : les tests @vitest-environment node n'ont pas de DOM.
  if (typeof document !== "undefined") {
    document.body.style.overflow = "";
  }
  // Nettoyage du localStorage entre chaque test — la discipline de cleanup
  // par fichier était inconsistante et causait des flakes dépendants de
  // l'ordre (recently-viewed, continue-watching, recent-searches, etc.).
  if (typeof localStorage !== "undefined") {
    localStorage.clear();
  }
});
afterAll(() => server.close());
