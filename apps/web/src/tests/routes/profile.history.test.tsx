/**
 * Tests de la route /profile/history — a11y du tablist (roving tabIndex + ←/→).
 *
 * Cible le fix M7 : avant, les 3 tabs (En cours / Terminées / Toutes) étaient
 * tous tabIndex=0 sans navigation flèche. Désormais roving tabIndex (actif=0,
 * autres=-1) + ←/→ qui focus + activent le tab adjacent (calque GameSectionNav).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import ProfileHistoryRoute from "@/routes/profile.history";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

/** Réponse paginée vide pour l'endpoint historique (on ne teste que les tabs). */
function mockEmptyHistory() {
  server.use(
    http.get("*/v1/me/watch-sessions/", () =>
      HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
    ),
  );
}

function renderHistory() {
  return renderRoute([{ path: "/profile/history", Component: ProfileHistoryRoute }], {
    initialEntries: ["/profile/history"],
  });
}

describe("ProfileHistoryRoute — tablist a11y (M7)", () => {
  it("roving tabIndex : seul le tab actif est dans le flux Tab (0), les autres à -1", async () => {
    mockEmptyHistory();
    renderHistory();
    const enCours = await screen.findByRole("tab", { name: /en cours/i });
    const terminees = screen.getByRole("tab", { name: /terminées/i });
    const toutes = screen.getByRole("tab", { name: /toutes/i });
    expect(enCours).toHaveAttribute("tabindex", "0");
    expect(terminees).toHaveAttribute("tabindex", "-1");
    expect(toutes).toHaveAttribute("tabindex", "-1");
  });

  it("ArrowRight déplace le focus + active le tab suivant", async () => {
    const user = userEvent.setup();
    mockEmptyHistory();
    renderHistory();
    const enCours = await screen.findByRole("tab", { name: /en cours/i });
    enCours.focus();
    await user.keyboard("{ArrowRight}");
    const terminees = screen.getByRole("tab", { name: /terminées/i });
    await waitFor(() => expect(terminees).toHaveFocus());
    expect(terminees).toHaveAttribute("aria-selected", "true");
    expect(terminees).toHaveAttribute("tabindex", "0");
    expect(enCours).toHaveAttribute("tabindex", "-1");
  });

  it("ArrowLeft depuis le 1er tab wrap au dernier", async () => {
    const user = userEvent.setup();
    mockEmptyHistory();
    renderHistory();
    const enCours = await screen.findByRole("tab", { name: /en cours/i });
    enCours.focus();
    await user.keyboard("{ArrowLeft}");
    const toutes = screen.getByRole("tab", { name: /toutes/i });
    await waitFor(() => expect(toutes).toHaveFocus());
    expect(toutes).toHaveAttribute("aria-selected", "true");
  });

  it("ArrowRight depuis le dernier tab wrap au premier", async () => {
    const user = userEvent.setup();
    mockEmptyHistory();
    renderHistory();
    const enCours = await screen.findByRole("tab", { name: /en cours/i });
    // Aller au dernier tab puis dépasser → wrap.
    enCours.focus();
    await user.keyboard("{ArrowLeft}"); // → Toutes (dernier)
    await waitFor(() => expect(screen.getByRole("tab", { name: /toutes/i })).toHaveFocus());
    await user.keyboard("{ArrowRight}"); // → En cours (wrap)
    await waitFor(() => expect(screen.getByRole("tab", { name: /en cours/i })).toHaveFocus());
  });
});

it("explique que le bouton Effacer tout concerne aussi les sessions des autres onglets", async () => {
  server.use(
    http.get("*/v1/me/watch-sessions/", () =>
      HttpResponse.json({ count: 1, next: null, previous: null, results: [] }),
    ),
  );
  const user = userEvent.setup();
  renderHistory();
  await screen.findByText("1 session de visionnage");
  await user.click(screen.getByRole("button", { name: "Effacer tout" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveAccessibleDescription(/toutes les sessions.*en cours et terminées/i);
  expect(dialog).not.toHaveTextContent("1 session");
});
