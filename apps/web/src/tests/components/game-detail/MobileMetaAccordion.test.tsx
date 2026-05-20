/**
 * Tests MobileMetaAccordion — toggle aria-expanded + persistance localStorage + teaser.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MobileMetaAccordion } from "@/components/game-detail/MobileMetaAccordion";

describe("MobileMetaAccordion — toggle + persistance", () => {
  const STORAGE_KEY = "gamestackr.game-detail.meta-expanded";

  it("teaser visible quand fermé, caché quand ouvert", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion teaser="2015 · CD Projekt · 5 plateformes">
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(screen.getByText(/2015 · cd projekt/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /détails du jeu/i }));
    await waitFor(() =>
      expect(screen.queryByText(/2015 · cd projekt/i)).not.toBeInTheDocument(),
    );
  });

  it("click toggle → localStorage persist 'true'", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    await user.click(btn);
    await waitFor(() => expect(localStorage.getItem(STORAGE_KEY)).toBe("true"));
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("initial open=true depuis localStorage", () => {
    localStorage.setItem(STORAGE_KEY, "true");
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Inner")).toBeInTheDocument();
    localStorage.clear();
  });

  it("sans teaser → pas de span teaser", () => {
    localStorage.clear();
    const { container } = render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(container.querySelector(".text-text-dim.text-xs")).toBeNull();
  });
});
