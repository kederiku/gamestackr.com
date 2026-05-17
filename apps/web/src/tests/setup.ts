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

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
