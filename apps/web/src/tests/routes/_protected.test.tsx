import { queryKeys } from "@gamestackr/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it } from "vitest";
import ProtectedRoute from "@/routes/_protected";
import ProfileSettingsRoute from "@/routes/profile.settings";
import { server } from "../msw/server";
import { mockApiError } from "../utils";

function renderProtectedSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/profile/settings"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/profile/settings" element={<ProfileSettingsRoute />} />
          </Route>
          <Route path="/login" element={<h1>Connexion</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

it("garde le même emplacement pour la page pendant le contrôle de session et après", async () => {
  renderProtectedSettings();
  const slot = screen
    .getByRole("status", { name: "Vérification de ta session" })
    .closest(".personal-page");
  expect(slot).not.toBeNull();
  expect((await screen.findByLabelText("Mot de passe actuel")).closest(".personal-page")).toBe(
    slot,
  );
});

it("conserve les codes de secours si la relecture du profil échoue après activation", async () => {
  const user = userEvent.setup();
  const account = { id: 1, username: "admin", two_factor_enabled: false };
  let confirmations = 0;
  server.use(
    http.get("*/v1/me/", () =>
      confirmations ? HttpResponse.json({}, { status: 503 }) : HttpResponse.json(account),
    ),
    http.post("*/v1/auth/2fa/confirm/", () => {
      confirmations++;
      return HttpResponse.json({ recovery_codes: ["aaaa-1111", "bbbb-2222"] });
    }),
  );
  renderProtectedSettings();
  await user.click(await screen.findByRole("button", { name: "Activer la 2FA" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(await dialog.findByRole("button", { name: /j'ai scanné/i }));
  await user.type(dialog.getByLabelText("Code de vérification"), "123456");
  await user.type(dialog.getByLabelText("Mot de passe"), "mot-de-passe-test");
  await user.click(dialog.getByRole("button", { name: "Activer la 2FA" }));

  expect(await screen.findByText("aaaa-1111")).toBeVisible();
  expect(dialog.getByRole("heading", { name: /codes de secours/i })).toHaveFocus();
  await user.click(dialog.getByRole("button", { name: /codes sauvegardés/i }));
  expect(screen.getByRole("alert")).toHaveTextContent(/actualiser ton profil/i);
  expect(screen.queryByRole("button", { name: "Activer la 2FA" })).toBeNull();
  server.use(
    http.get("*/v1/me/", () => HttpResponse.json({ ...account, two_factor_enabled: true })),
  );
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText(/double authentification est active/i)).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "Activer la 2FA" })).toBeNull();
  expect(confirmations).toBe(1);
});

it.each([
  "réseau",
  429,
  408,
])("préserve la saisie entre l'échec de relecture (%s) et la reprise", async (failure) => {
  const user = userEvent.setup();
  const client = renderProtectedSettings();
  const input = await screen.findByLabelText("Mot de passe actuel");
  await user.type(input, "mot-de-passe-test");
  if (typeof failure === "number") mockApiError("get", "/v1/me/", failure);
  else server.use(http.get("*/v1/me/", () => HttpResponse.error()));
  await act(() => client.invalidateQueries({ queryKey: queryKeys.me() }));
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(input).toBeInTheDocument();
  server.use(http.get("*/v1/me/", () => HttpResponse.json({ id: 1, username: "admin" })));
  await user.click(retry);
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.getByLabelText("Mot de passe actuel")).toHaveValue("mot-de-passe-test");
});

it("masque les informations en cache après un refus d'accès explicite", async () => {
  const client = renderProtectedSettings();
  await screen.findByLabelText("Mot de passe actuel");
  mockApiError("get", "/v1/me/", 403);
  await act(() => client.invalidateQueries({ queryKey: queryKeys.me() }));
  expect(
    await screen.findByRole("heading", { name: /impossible de vérifier ta session/i }),
  ).toBeVisible();
  expect(screen.queryByLabelText("Mot de passe actuel")).toBeNull();
});

it("quitte immédiatement la page privée après un 401, même avec un profil en cache", async () => {
  const client = renderProtectedSettings();
  await screen.findByLabelText("Mot de passe actuel");
  mockApiError("get", "/v1/me/", 401);
  mockApiError("post", "/v1/auth/web/refresh/", 401);
  await act(() => client.invalidateQueries({ queryKey: queryKeys.me() }));
  expect(await screen.findByRole("heading", { name: "Connexion" })).toBeVisible();
  expect(screen.queryByLabelText("Mot de passe actuel")).toBeNull();
  expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
});
