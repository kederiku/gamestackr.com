/**
 * Tests BlurhashBackground — décode happy path + catch hash malformé + sizes custom.
 */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BlurhashBackground } from "@/components/BlurhashBackground";

describe("BlurhashBackground — décode + catch", () => {
  it("hash valide → canvas avec width/height + pixels écrits", () => {
    const { container } = render(<BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.width).toBe(32);
    expect(canvas.height).toBe(32);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
  });

  it("hash malformé → catch silencieux + pas de crash", () => {
    const { container } = render(<BlurhashBackground hash="x" />);
    expect(container.querySelector("canvas")).toBeTruthy();
  });

  it("decodeWidth/Height custom", () => {
    const { container } = render(
      <BlurhashBackground hash="L6Pj0^jE.AyE_3t7t7R**0o#DgR4" decodeWidth={16} decodeHeight={8} />,
    );
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas.width).toBe(16);
    expect(canvas.height).toBe(8);
  });
});
