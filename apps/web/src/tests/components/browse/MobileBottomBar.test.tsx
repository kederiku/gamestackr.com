/**
 * Tests MobileBottomBar — pluralisation count + hasMore + visibilité au scroll.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { CookieBanner } from "@/components/CookieBanner";
import { useCookieNoticeStore } from "@/consent/store";

beforeEach(() => {
  useCookieNoticeStore.setState({ dismissed: true });
  Object.defineProperty(window, "scrollY", { value: 0, writable: true });
});

afterEach(() => {
  useCookieNoticeStore.setState({ dismissed: false });
  Object.defineProperty(window, "scrollY", { value: 0, writable: true });
});

describe("MobileBottomBar — pluralisation + branches", () => {
  it("singular '1 jeu' (pas '1 jeux')", async () => {
    render(<MobileBottomBar count={1} onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    await screen.findByRole("button", { name: /^filtres$/i });
    expect(screen.getByText(/1 jeu\b/)).toBeInTheDocument();
    expect(screen.queryByText(/1 jeu\+/)).not.toBeInTheDocument();
  });

  it("avec hasMore=true → '+' affiché", async () => {
    render(<MobileBottomBar count={20} hasMore onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    await screen.findByRole("button", { name: /^filtres$/i });
    expect(screen.getByText(/20\+ jeux/)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// MobileBottomBar — visibility + count + click
// ---------------------------------------------------------------------------

describe("MobileBottomBar — visibility + count", () => {
  it("n’ajoute le raccourci Filtres à la tabulation qu’après fermeture du bandeau cookies", async () => {
    const user = userEvent.setup();
    useCookieNoticeStore.setState({ dismissed: false });
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    render(
      <MemoryRouter>
        <MobileBottomBar count={10} onOpenFilters={vi.fn()} />
        <CookieBanner />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: "Filtres" })).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("link", { name: /en savoir plus/i })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Compris" }));
    expect(await screen.findByRole("button", { name: "Filtres" })).toBeVisible();
  });

  it("ne rend rien tant que scrollY < threshold", () => {
    Object.defineProperty(window, "scrollY", { value: 0, writable: true });
    render(<MobileBottomBar count={10} onOpenFilters={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /filtres/i })).not.toBeInTheDocument();
  });

  it("apparaît au scroll > threshold avec count", async () => {
    render(<MobileBottomBar count={10} hasMore onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /filtres/i });
    expect(btn).toBeInTheDocument();
    // "10+ jeux"
    expect(screen.getByText(/10\+ jeux/i)).toBeInTheDocument();
  });

  it("click sur bouton Filtres appelle onOpenFilters", async () => {
    const user = userEvent.setup();
    const onOpenFilters = vi.fn();
    render(<MobileBottomBar count={5} onOpenFilters={onOpenFilters} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /filtres/i });
    await user.click(btn);
    expect(onOpenFilters).toHaveBeenCalled();
  });
});
