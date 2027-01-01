/**
 * Tests BlurhashBackground — décode happy path + catch hash malformé + sizes custom.
 */

import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlurhashBackground } from "@/components/BlurhashBackground";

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

afterEach(() => vi.restoreAllMocks());

describe("BlurhashBackground — décode + catch", () => {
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
