/**
 * Tests useInfiniteScroll — observer stable + garde anti-cascade (BUG-M8).
 *
 * On installe un IntersectionObserver contrôlable : chaque instance est
 * enregistrée et son callback peut être déclenché manuellement par le test
 * (`fireIntersect`). On vérifie que l'observer n'est PAS recréé quand `enabled`
 * change et que seules les intersections survenant pendant `enabled=true`
 * appellent `onIntersect` — ce qui empêche la cascade de chargements quand le
 * sentinel reste visible après qu'un fetch se termine.
 */

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

interface ControllableObserver {
  callback: IntersectionObserverCallback;
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

let observers: ControllableObserver[] = [];

class ControllableIO {
  callback: IntersectionObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn(() => {
    observers = observers.filter((o) => o !== (this as unknown as ControllableObserver));
  });
  takeRecords = vi.fn(() => []);
  root = null;
  rootMargin = "";
  thresholds: number[] = [];

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    observers.push(this as unknown as ControllableObserver);
  }
}

function report(obs: ControllableObserver | undefined, ...states: boolean[]) {
  if (!obs) throw new Error("no observer registered");
  obs.callback(
    states.map((isIntersecting) => ({ isIntersecting }) as IntersectionObserverEntry),
    obs as unknown as IntersectionObserver,
  );
}

function fireIntersect() {
  report(observers.at(-1), true);
}

const originalIO = globalThis.IntersectionObserver;

beforeEach(() => {
  observers = [];
  Object.defineProperty(globalThis, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: ControllableIO,
  });
});

afterEach(() => {
  Object.defineProperty(globalThis, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: originalIO,
  });
});

describe("useInfiniteScroll", () => {
  it("ignore une intersection déjà en file si la sentinelle a été remplacée", () => {
    const onIntersect = vi.fn();
    const { result } = renderHook(() => useInfiniteScroll(onIntersect));
    result.current(document.createElement("div"));
    const first = observers.at(-1);
    result.current(document.createElement("div"));
    report(first, true);
    expect(onIntersect).not.toHaveBeenCalled();
    fireIntersect();
    expect(onIntersect).toHaveBeenCalledOnce();
  });

  it("utilise la dernière position d’une rafale d’intersections", () => {
    const onIntersect = vi.fn();
    const { result } = renderHook(() => useInfiniteScroll(onIntersect));
    result.current(document.createElement("div"));
    const observer = observers.at(-1);
    report(observer, true, false);
    expect(onIntersect).not.toHaveBeenCalled();
    report(observer, false, true);
    expect(onIntersect).toHaveBeenCalledOnce();
  });

  it("appelle onIntersect quand le sentinel intersecte et enabled=true", () => {
    const onIntersect = vi.fn();
    const { result } = renderHook(() => useInfiniteScroll(onIntersect, { enabled: true }));
    act(() => {
      result.current(document.createElement("div"));
    });
    fireIntersect();
    expect(onIntersect).toHaveBeenCalledTimes(1);
  });

  it("n'appelle pas onIntersect tant que enabled=false", () => {
    const onIntersect = vi.fn();
    const { result } = renderHook(() => useInfiniteScroll(onIntersect, { enabled: false }));
    act(() => {
      result.current(document.createElement("div"));
    });
    fireIntersect();
    expect(onIntersect).not.toHaveBeenCalled();
  });

  it("ne recrée pas l'observer quand enabled passe true→false→true (pas de cascade)", () => {
    // Scénario BUG-M8 : le sentinel reste dans le viewport (page courte).
    // 1) enabled=true → 1 intersection → 1 onIntersect (déclenche le fetch).
    // 2) le fetch met enabled=false ; une intersection résiduelle ne fait rien.
    // 3) le fetch finit, enabled repasse à true SANS recréer l'observer ;
    //    sans nouvelle intersection, aucun appel supplémentaire.
    const onIntersect = vi.fn();
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useInfiniteScroll(onIntersect, { enabled }),
      { initialProps: { enabled: true } },
    );
    act(() => {
      result.current(document.createElement("div"));
    });
    expect(observers.length).toBe(1);

    fireIntersect();
    expect(onIntersect).toHaveBeenCalledTimes(1);

    // Fetch en cours : enabled=false. Une intersection résiduelle est ignorée.
    rerender({ enabled: false });
    fireIntersect();
    expect(onIntersect).toHaveBeenCalledTimes(1);

    // Fetch terminé : enabled=true. L'observer ne doit PAS avoir été recréé,
    // et sans nouvelle intersection aucun appel supplémentaire ne survient.
    rerender({ enabled: true });
    expect(observers.length).toBe(1);
    expect(onIntersect).toHaveBeenCalledTimes(1);
  });

  it("reflète enabled au render courant sans dépendre d'un effet post-peinture (L14)", () => {
    // `enabledRef` est synchronisé dans le corps du hook : dès qu'un render
    // change `enabled`, l'observer voit la nouvelle valeur — pas de fenêtre
    // stale entre le render et un useEffect.
    const onIntersect = vi.fn();
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useInfiniteScroll(onIntersect, { enabled }),
      { initialProps: { enabled: false } },
    );
    act(() => {
      result.current(document.createElement("div"));
    });
    // Désactivé : une intersection est ignorée.
    fireIntersect();
    expect(onIntersect).not.toHaveBeenCalled();

    // Réactivé au render → la ref doit immédiatement refléter true.
    rerender({ enabled: true });
    fireIntersect();
    expect(onIntersect).toHaveBeenCalledTimes(1);
  });

  it("disconnecte l'observer quand le node passe à null", () => {
    const onIntersect = vi.fn();
    const { result } = renderHook(() => useInfiniteScroll(onIntersect, { enabled: true }));
    act(() => {
      result.current(document.createElement("div"));
    });
    const obs = observers.at(-1);
    act(() => {
      result.current(null);
    });
    expect(obs?.disconnect).toHaveBeenCalled();
  });
});
