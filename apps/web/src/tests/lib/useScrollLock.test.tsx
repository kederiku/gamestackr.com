/**
 * Tests du hook `useScrollLock` — verrou du scroll body au montage, restauration
 * de la valeur précédente au démontage / désactivation.
 */

import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useScrollLock } from "@/lib/useScrollLock";

function Locker({ active = true }: { active?: boolean }) {
  useScrollLock(active);
  return null;
}

afterEach(() => {
  document.body.style.overflow = "";
});

describe("useScrollLock", () => {
  it("verrouille le scroll body au montage (overflow: hidden)", () => {
    render(<Locker />);
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("restaure la valeur précédente d'overflow au démontage", () => {
    document.body.style.overflow = "scroll";
    const { unmount } = render(<Locker />);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("scroll");
  });

  it("conserve le verrou jusqu’au dernier démontage, quel que soit l’ordre", () => {
    const first = render(<Locker />);
    const second = render(<Locker />);
    first.unmount();
    expect(document.body.style.overflow).toBe("hidden");
    second.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("ne verrouille pas quand active=false", () => {
    document.body.style.overflow = "auto";
    render(<Locker active={false} />);
    expect(document.body.style.overflow).toBe("auto");
  });

  it("verrouille / déverrouille quand `active` change", () => {
    document.body.style.overflow = "auto";
    const { rerender } = render(<Locker active={false} />);
    expect(document.body.style.overflow).toBe("auto");
    rerender(<Locker active={true} />);
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<Locker active={false} />);
    expect(document.body.style.overflow).toBe("auto");
  });
});
