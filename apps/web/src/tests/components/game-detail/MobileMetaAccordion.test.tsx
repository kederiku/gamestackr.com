/**
 * Tests MobileMetaAccordion — toggle aria-expanded + persistance (store prefs) + teaser.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { MobileMetaAccordion } from "@/components/game-detail/MobileMetaAccordion";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { migrateLegacyDisplayPrefs, useDisplayPrefsStore } from "@/prefs/store";

describe("MobileMetaAccordion — toggle + persistance", () => {
  const LEGACY_STORAGE_KEY = STORAGE_KEYS.gameDetailMetaExpanded;

  beforeEach(() => {
    // Store singleton : reset de la pref AVANT clear (le middleware persist
    // écrit à chaque set).
    useDisplayPrefsStore.setState({ gameDetailMetaExpanded: false });
    localStorage.clear();
  });

  it("teaser visible quand fermé, caché quand ouvert", async () => {
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion teaser="2015 · CD Projekt · 5 plateformes">
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(screen.getByText(/2015 · cd projekt/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /détails du jeu/i }));
    await waitFor(() => expect(screen.queryByText(/2015 · cd projekt/i)).not.toBeInTheDocument());
  });

  it("click toggle → persistance store prefs (gameDetailMetaExpanded=true)", async () => {
    const user = userEvent.setup();
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    await user.click(btn);
    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEYS.displayPrefs);
      const persisted = JSON.parse(raw ?? "{}") as {
        state?: { gameDetailMetaExpanded?: boolean };
      };
      expect(persisted.state?.gameDetailMetaExpanded).toBe(true);
    });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("initial open=true depuis l'ancienne clé RAW (migration douce)", async () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, "true");
    migrateLegacyDisplayPrefs();
    await useDisplayPrefsStore.persist.rehydrate();
    render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    const btn = screen.getByRole("button", { name: /détails du jeu/i });
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Inner")).toBeInTheDocument();
    // La clé RAW a été absorbée puis supprimée.
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  });

  it("sans teaser → pas de span teaser", () => {
    const { container } = render(
      <MobileMetaAccordion>
        <div>Inner</div>
      </MobileMetaAccordion>,
    );
    expect(container.querySelector(".text-text-dim.text-xs")).toBeNull();
  });
});
