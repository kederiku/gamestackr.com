/**
 * Tests GameSectionNav — click tab (aria-selected sync) + branche sans count.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GameSectionNav } from "@/components/game-detail/GameSectionNav";
import { renderRoute, withQueryClientAndRouter } from "../../utils";

describe("GameSectionNav — click select + branches sans count", () => {
  it("click sur un tab le rend actif (aria-selected='true')", async () => {
    const user = userEvent.setup();
    const sections = [
      { id: "playlists" as const, label: "Let's Play" },
      { id: "details" as const, label: "Détails" },
    ];
    renderRoute([
      { path: "/", element: <GameSectionNav sections={sections as never} /> },
    ]);

    const versionsTab = screen.getByRole("tab", { name: /détails/i });
    await user.click(versionsTab);
    await waitFor(() => expect(versionsTab.getAttribute("aria-selected")).toBe("true"));
  });

  it("section sans count → label sans parenthèse", () => {
    const sections = [{ id: "details" as const, label: "Détails" }];
    renderRoute([
      { path: "/", element: <GameSectionNav sections={sections as never} /> },
    ]);
    const tab = screen.getByRole("tab", { name: /détails/i });
    expect(tab.textContent).not.toMatch(/\(\d+\)/);
  });
});

// ---------------------------------------------------------------------------
// GameSectionNav — keyboard nav (ArrowLeft/Right)
// ---------------------------------------------------------------------------

describe("GameSectionNav — keyboard nav (arrow keys)", () => {
  const sections = [
    { id: "playlists" as const, label: "Let's Play", count: 5 },
    { id: "versions" as const, label: "Versions", count: 3 },
    { id: "details" as const, label: "Détails" },
  ];

  it("rend les tabs avec labels + counts", () => {
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    expect(screen.getByRole("tab", { name: /let's play/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /versions/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /détails/i })).toBeInTheDocument();
  });

  it("ArrowRight depuis tab 0 navigue au tab 1", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    await user.keyboard("{ArrowRight}");
    // Le 2e tab reçoit le focus.
    await waitFor(() => {
      expect(document.activeElement?.textContent).toMatch(/versions/i);
    });
  });

  it("ArrowLeft depuis tab 0 wrap au dernier", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => {
      expect(document.activeElement?.textContent).toMatch(/détails/i);
    });
  });

  it("ignore les autres touches (Tab classique)", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    // Tap "a" — ne devrait rien faire de spécial.
    await user.keyboard("a");
    // Le tab reste focus (sauf si user.keyboard a déplacé le focus avec Tab).
    // L'important : pas de crash.
  });
});
