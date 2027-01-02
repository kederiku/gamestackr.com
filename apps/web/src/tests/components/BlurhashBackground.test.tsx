/**
 * Tests BlurhashBackground — décode happy path + catch hash malformé + sizes custom.
 */

import { render } from "@testing-library/react";
import { decode } from "blurhash";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlurhashBackground } from "@/components/BlurhashBackground";

vi.mock("blurhash", { spy: true });

// JSDOM ne fournit pas de contexte 2D. Le décodage reste celui de blurhash.
function mockCanvas() {
  const putImageData = vi.fn();
  const context = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  return putImageData;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("ne peint que les aperçus visibles et oublie les images déjà retirées", () => {
  const putImageData = mockCanvas();
  const observed = new Set<Element>();
  const notify = vi.fn<(target: Element, isIntersecting: boolean) => void>();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        notify.mockImplementation((target, isIntersecting) =>
          callback([{ target, isIntersecting }]),
        );
      }
      observe(target: Element) {
        observed.add(target);
      }
      unobserve(target: Element) {
        observed.delete(target);
      }
      disconnect() {
        observed.clear();
      }
    },
  );
  const { container, unmount } = render(
    Array.from({ length: 48 }, (_, index) => (
      <BlurhashBackground
        key={String.fromCharCode(65 + index)}
        hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4"
      />
    )),
  );
  expect(decode).toHaveBeenCalledTimes(0);
  const canvases = container.querySelectorAll("canvas");
  expect(observed.size).toBe(48);
  notify(canvases.item(0), false);
  expect(putImageData).not.toHaveBeenCalled();
  notify(canvases.item(0), true);
  expect(putImageData).toHaveBeenCalledTimes(1);
  expect(observed.size).toBe(47);
  unmount();
  expect(observed.size).toBe(0);
  notify(canvases.item(1), true);
  expect(decode).toHaveBeenCalledTimes(1);
  expect(putImageData).toHaveBeenCalledTimes(1);
});

describe("BlurhashBackground — sans IntersectionObserver", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", undefined);
  });
  it("hash valide → canvas avec width/height + pixels écrits", () => {
    const putImageData = mockCanvas();
    const { container } = render(<BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.width).toBe(32);
    expect(canvas.height).toBe(32);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
    expect(putImageData).toHaveBeenCalledWith({ data: expect.any(Uint8ClampedArray) }, 0, 0);
    expect(putImageData.mock.calls[0]?.[0].data[3]).toBe(255);
  });

  it("hash malformé → catch silencieux + pas de crash", () => {
    const putImageData = mockCanvas();
    const { container } = render(<BlurhashBackground hash="x" />);
    expect(container.querySelector("canvas")).toBeTruthy();
    expect(putImageData).not.toHaveBeenCalled();
  });

  it("decodeWidth/Height custom", () => {
    const putImageData = mockCanvas();
    const { container } = render(
      <BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" decodeWidth={16} decodeHeight={8} />,
    );
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas.width).toBe(16);
    expect(canvas.height).toBe(8);
    expect(putImageData.mock.calls[0]?.[0].data).toHaveLength(16 * 8 * 4);
  });
});
