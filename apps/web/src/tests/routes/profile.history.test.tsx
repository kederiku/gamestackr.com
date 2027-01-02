/**
 * Tests de la route /profile/history — a11y du tablist (roving tabIndex + ←/→).
 *
 * Cible le fix M7 : avant, les 3 tabs (En cours / Terminées / Toutes) étaient
 * tous tabIndex=0 sans navigation flèche. Désormais roving tabIndex (actif=0,
 * autres=-1) + ←/→ qui focus + activent le tab adjacent (calque GameSectionNav).
 */

import { queryKeys } from "@gamestackr/api-client";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
import ProfileHistoryRoute from "@/routes/profile.history";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

vi.mock("@/lib/toast", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

const session = {
  id: 7,
  video_title: "La descente",
  playlist_id: 3,
  youtube_id: "abc123",
  ep_num: 1,
  game_name: "Hollow Knight",
  creator_name: "Vykker",
  progress_seconds: 20,
  duration_seconds: 100,
};
const page = { count: 1, results: [session], next: null, previous: null };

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

it("annonce le chargement puis propose de découvrir des jeux dans chaque onglet vide", async () => {
  mockEmptyHistory();
  renderHistory();
  const count = screen.getByRole("status");
  expect(count).toHaveTextContent(/chargement de ton historique/i);
  expect(screen.queryByText(/aucune vidéo/i)).toBeNull();
  expect(await screen.findByText("Aucune vidéo en cours")).toBeVisible();
  expect(count).toBeInTheDocument();
  expect(count).toHaveClass("min-h-5");
  expect(count).toBeEmptyDOMElement();
  expect(screen.getByRole("link", { name: /explorer le catalogue/i })).toHaveAttribute(
    "href",
    "/browse",
  );
  await userEvent.click(screen.getByRole("tab", { name: "Terminées" }));
  expect(await screen.findByText("Aucune vidéo terminée")).toBeVisible();
  await userEvent.click(screen.getByRole("tab", { name: "Toutes" }));
  expect(await screen.findByText("Ton historique est vide")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Effacer tout" })).toBeNull();
});

it("relance la lecture de l’onglet sélectionné après une panne initiale", async () => {
  server.use(http.get("*/v1/me/watch-sessions/", () => HttpResponse.error()));
  renderHistory();
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(screen.getByRole("alert")).toHaveTextContent(/charger ton historique/i);
  expect(screen.queryByText(/aucune vidéo/i)).toBeNull();
  server.use(http.get("*/v1/me/watch-sessions/", () => HttpResponse.json(page)));
  await userEvent.click(retry);
  expect(await screen.findByText(session.video_title)).toBeVisible();
});

it("garde les premières sessions et relance uniquement la page en échec", async () => {
  const requested: string[] = [];
  server.use(
    http.get("*/v1/me/watch-sessions/", ({ request }) => {
      const current = new URL(request.url).searchParams.get("page") ?? "";
      requested.push(current);
      if (current === "1") return HttpResponse.json({ ...page, count: 2, next: "?page=2" });
      if (requested.length === 2) return HttpResponse.error();
      return HttpResponse.json({
        ...page,
        count: 2,
        results: [{ ...session, id: 8, video_title: "Le lac" }],
      });
    }),
  );
  renderHistory();
  await userEvent.click(await screen.findByRole("button", { name: "Charger plus de sessions" }));
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(screen.getByText("2 sessions de visionnage")).toBeVisible();
  expect(screen.getByText(session.video_title)).toBeVisible();
  await userEvent.click(retry);
  expect(await screen.findByText("Le lac")).toBeVisible();
  expect(requested).toEqual(["1", "2", "2"]);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("conserve la liste et permet de la rafraîchir après une erreur en arrière-plan", async () => {
  server.use(http.get("*/v1/me/watch-sessions/", () => HttpResponse.json(page)));
  const { queryClient } = renderHistory();
  const card = await screen.findByText(session.video_title);
  server.use(http.get("*/v1/me/watch-sessions/", () => HttpResponse.error()));
  await act(() =>
    queryClient.invalidateQueries({ queryKey: queryKeys.watchSessions.historyAll() }),
  );
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(card).toBeVisible();
  mockEmptyHistory();
  await userEvent.click(retry);
  expect(await screen.findByText("Aucune vidéo en cours")).toBeVisible();
});

it("garde les vidéos en cas d’échec de l’effacement et accepte un nouvel essai", async () => {
  localStorage.setItem(STORAGE_KEYS.continueWatching, "[]");
  let cleared = false;
  server.use(
    http.get("*/v1/me/watch-sessions/", () =>
      HttpResponse.json(cleared ? { ...page, count: 0, results: [] } : page),
    ),
    http.delete("*/v1/me/watch-sessions/clear/", () => HttpResponse.error()),
  );
  renderHistory();
  await screen.findByText(session.video_title);
  await userEvent.click(screen.getByRole("button", { name: "Effacer tout" }));
  const dialog = within(screen.getByRole("dialog"));
  const confirm = dialog.getByRole("button", { name: "Effacer tout" });
  await userEvent.click(confirm);
  expect(await dialog.findByRole("alert")).toHaveTextContent(/impossible d’effacer/i);
  expect(localStorage.getItem(STORAGE_KEYS.continueWatching)).toBe("[]");
  expect(screen.getByText(session.video_title)).toBeVisible();
  server.use(
    http.delete("*/v1/me/watch-sessions/clear/", () => {
      cleared = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await userEvent.click(confirm);
  expect(await screen.findByText("Aucune vidéo en cours")).toBeVisible();
  expect(notify.success).toHaveBeenCalledWith("Historique effacé.");
  expect(localStorage.getItem(STORAGE_KEYS.continueWatching)).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("tab", { name: "En cours" })).toHaveFocus();
});

describe("ProfileHistoryRoute — tablist a11y (M7)", () => {
  it("Début et Fin rejoignent le premier et le dernier onglet", async () => {
    const user = userEvent.setup();
    mockEmptyHistory();
    renderHistory();
    const first = await screen.findByRole("tab", { name: "En cours" });
    first.focus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Toutes", selected: true })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
  });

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
