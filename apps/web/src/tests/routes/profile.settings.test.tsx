/**
 * Paramètres du compte — sécurité et droits RGPD.
 */

import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useRecentSearches } from "@/lib/useRecentSearches";
import ProfileSettingsRoute from "@/routes/profile.settings";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

function renderSettings() {
  return renderRoute(
    [
      { path: "/profile/settings", Component: ProfileSettingsRoute },
      { path: "/", element: <div>Accueil</div> },
    ],
    { initialEntries: ["/profile/settings"] },
  );
}

describe("ProfileSettingsRoute — sécurité", () => {
  it("garde les codes de secours visibles après la mise à jour du profil", async () => {
    const user = userEvent.setup();
    let enabled = false;
    server.use(
      http.get("*/v1/me/", () =>
        HttpResponse.json({ id: 1, username: "admin", two_factor_enabled: enabled }),
      ),
      http.post("*/v1/auth/2fa/confirm/", () => {
        enabled = true;
        return HttpResponse.json({ recovery_codes: ["aaaa-1111", "bbbb-2222"] });
      }),
    );
    renderSettings();

    await user.click(await screen.findByRole("button", { name: "Activer la 2FA" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.click(await dialog.findByRole("button", { name: /j'ai scanné/i }));
    await user.type(dialog.getByLabelText("Code de vérification"), "123456");
    await user.type(dialog.getByLabelText(/mot de passe/i), "mot-de-passe-test");
    await user.click(dialog.getByRole("button", { name: "Activer la 2FA" }));

    expect(await screen.findByText("aaaa-1111")).toBeInTheDocument();
    expect(dialog.getByRole("heading", { name: /codes de secours/i })).toHaveFocus();
    await user.tab({ shift: true });
    const close = dialog.getByRole("button", { name: /codes sauvegardés/i });
    expect(close).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText(/double authentification est active/i)).toBeInTheDocument();
  });
});

describe("ProfileSettingsRoute — droits RGPD", () => {
  it("supprime le compte après confirmation et purge la recherche globale ouverte", async () => {
    const user = userEvent.setup();
    const { result } = renderHook(useRecentSearches);
    act(() => result.current.add("Zelda"));
    expect(result.current.items).toHaveLength(1);
    let deleteCalled = false;
    server.use(
      http.delete("*/v1/me/", () => {
        deleteCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderSettings();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /supprimer mon compte/i })).toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: /supprimer mon compte/i }));
    // La modale de confirmation s'ouvre.
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    // Le bouton de confirmation est désactivé tant que le mot de passe est vide.
    expect(screen.getByRole("button", { name: /supprimer définitivement/i })).toBeDisabled();

    // Scoper la requête à la modale : la section sécurité de la page contient
    // aussi des champs « Mot de passe » (changement de mdp).
    await user.type(within(dialog).getByLabelText(/mot de passe/i), "pw");
    await user.click(screen.getByRole("button", { name: /supprimer définitivement/i }));

    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(deleteCalled).toBe(true);
    expect(localStorage.getItem(STORAGE_KEYS.recentSearches)).toBeNull();
    expect(result.current.items).toEqual([]);
    act(() => result.current.add("Mario"));
    expect(result.current.items.map((item) => item.query)).toEqual(["Mario"]);
  });

  describe("export", () => {
    beforeEach(() => {
      // jsdom n'implémente pas createObjectURL → mock + spy sur le download.
      // biome-ignore lint/suspicious/noExplicitAny: mock test
      (URL as any).createObjectURL = vi.fn(() => "blob:mock");
      // biome-ignore lint/suspicious/noExplicitAny: mock test
      (URL as any).revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    it("déclenche le téléchargement du JSON d'export", async () => {
      const user = userEvent.setup();
      renderSettings();
      const btn = await screen.findByRole("button", { name: /télécharger mes données/i });
      await user.click(btn);
      await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
      expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    });
  });

  it("envoie un PATCH lors de l'enregistrement du profil (rectification)", async () => {
    const user = userEvent.setup();
    let patched: Record<string, unknown> | null = null;
    server.use(
      http.patch("*/v1/me/", async ({ request }) => {
        patched = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 1, username: "admin", ...patched });
      }),
    );

    renderSettings();
    const emailInput = await screen.findByLabelText(/adresse e-mail/i);
    await user.clear(emailInput);
    await user.type(emailInput, "updated@example.com");
    const confirmEmail = screen.getByLabelText(/mot de passe pour modifier/i);
    await user.type(confirmEmail, "mdp-fictif");
    await user.click(screen.getByRole("button", { name: /enregistrer/i }));

    await waitFor(() => expect(patched).not.toBeNull(), { timeout: 3000 });
    expect(patched).toMatchObject({ email: "updated@example.com", current_password: "mdp-fictif" });
    await waitFor(() => expect(confirmEmail).not.toBeInTheDocument());
  });
});

it("garde les modifications et indique le champ refusé pendant la mise à jour", async () => {
  const user = userEvent.setup();
  server.use(
    http.patch("*/v1/me/", () =>
      HttpResponse.json({ current_password: ["Mot de passe requis."] }, { status: 400 }),
    ),
  );
  renderSettings();
  const email = await screen.findByLabelText(/adresse e-mail/i);
  await user.clear(email);
  await user.type(email, "essai@example.test");
  const password = screen.getByLabelText(/mot de passe pour modifier/i);
  await user.type(password, "essai");
  await user.click(screen.getByRole("button", { name: "Enregistrer" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/mot de passe/i);
  expect(password).toHaveAttribute("aria-invalid", "true");
  expect(email).toHaveValue("essai@example.test");
  await user.clear(email);
  await user.type(email, "admin@example.com");
  expect(password).not.toBeInTheDocument();
});

it("conserve le brouillon en cas de panne et de relecture du profil", async () => {
  const user = userEvent.setup();
  server.use(http.patch("*/v1/me/", () => new HttpResponse(null, { status: 503 })));
  const { queryClient } = renderSettings();
  const first = await screen.findByLabelText("Prénom");
  await user.clear(first);
  await user.type(first, "Essai");
  await user.click(screen.getByRole("button", { name: "Enregistrer" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/enregistrer/i);
  server.use(
    http.get("*/v1/me/", () =>
      HttpResponse.json({
        id: 1,
        username: "admin",
        email: "admin@example.com",
        two_factor_enabled: true,
      }),
    ),
  );
  await act(async () => {
    await queryClient.invalidateQueries();
  });
  expect(screen.getByLabelText("Prénom")).toHaveValue("Essai");
  expect(screen.queryByLabelText(/mot de passe pour modifier/i)).toBeNull();
});

it("place le refus de suppression dans la fenêtre et efface l’erreur à sa fermeture", async () => {
  const user = userEvent.setup();
  server.use(
    http.delete("*/v1/me/", () =>
      HttpResponse.json({ password: ["Mot de passe incorrect."] }, { status: 400 }),
    ),
  );
  renderSettings();
  const remove = await screen.findByRole("button", { name: "Supprimer mon compte" });
  await user.click(remove);
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText("Mot de passe"), "essai");
  await user.click(dialog.getByRole("button", { name: /supprimer définitivement/i }));
  expect(await dialog.findByRole("alert")).toHaveTextContent(/mot de passe incorrect/i);
  await user.click(dialog.getByRole("button", { name: "Annuler" }));
  await user.click(remove);
  expect(within(screen.getByRole("dialog")).queryByRole("alert")).toBeNull();
});
