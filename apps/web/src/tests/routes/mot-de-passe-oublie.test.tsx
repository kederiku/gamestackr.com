/**
 * Tests de la réinitialisation de mot de passe par code (/mot-de-passe-oublie).
 */

import { onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import Root from "@/root";
import MotDePasseOublieRoute from "@/routes/mot-de-passe-oublie";
import { server } from "../msw/server";
import { mockApiError, renderRoute } from "../utils";

// JSDOM ne sait pas analyser les directives CSS de Tailwind importées par Root.
vi.mock("@/styles/globals.css", () => ({}));

function renderPage(initialEntries: string[] = ["/mot-de-passe-oublie"]) {
  return renderRoute(
    [
      { path: "/mot-de-passe-oublie", Component: MotDePasseOublieRoute },
      { path: "/login", element: <h1>Connexion</h1> },
    ],
    { initialEntries },
  );
}

describe("MotDePasseOublieRoute", () => {
  it("rend la main hors ligne sans relancer la demande à la reconnexion", async () => {
    const user = userEvent.setup();
    const online = onlineManager.isOnline();
    const send = vi.fn(() => HttpResponse.error());
    server.use(http.post("*/v1/auth/password/reset/request/", send));
    try {
      onlineManager.setOnline(false);
      renderRoute(
        [{ Component: Root, children: [{ path: "/", Component: MotDePasseOublieRoute }] }],
        { initialEntries: ["/?email=toi%40exemple.fr"] },
      );
      const submit = screen.getByRole("button", { name: /envoyer un code/i });
      await user.click(submit);
      expect(await screen.findByRole("alert")).toHaveTextContent(/impossible d'envoyer/i);
      expect(submit).toBeEnabled();
      expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("toi@exemple.fr");
      onlineManager.setOnline(true);
      expect(send).toHaveBeenCalledOnce();
    } finally {
      onlineManager.setOnline(online);
    }
  });

  it("affiche l'échec d'envoi du code sur la page hors du layout principal", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/password/reset/request/", 503);
    renderRoute(
      [
        {
          Component: Root,
          children: [{ path: "/mot-de-passe-oublie", Component: MotDePasseOublieRoute }],
        },
      ],
      { initialEntries: ["/mot-de-passe-oublie?email=toi%40exemple.fr"] },
    );

    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/impossible d'envoyer le code/i);
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("toi@exemple.fr");
    await user.clear(screen.getByLabelText("Adresse e-mail"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("affiche d'abord l'étape de demande (e-mail)", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /mot de passe oublié/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /envoyer un code/i })).toBeInTheDocument();
  });

  it("permet de saisir un code déjà reçu sans demander de nouvel envoi", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "J’ai déjà un code" }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });
    expect(screen.getByLabelText("Adresse e-mail")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Renvoyer un code" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Retour à la connexion" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("passe à l'étape de confirmation après l'envoi du code", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText("Étape 1 sur 2")).toBeVisible();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /nouveau mot de passe/i })).toBeInTheDocument(),
    );
    // L'e-mail est conservé d'une étape à l'autre.
    expect(screen.getByDisplayValue("toi@exemple.fr")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Étape 2 sur 2")).toBeVisible());
    expect(screen.getByLabelText("Code de vérification")).toHaveFocus();
    expect(screen.getByLabelText("Nouveau mot de passe")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(screen.getByRole("button", { name: "Afficher le nouveau mot de passe" })).toBeVisible();
  });

  it("envoie { email, code, new_password } à la confirmation (happy path)", async () => {
    const user = userEvent.setup();
    let payload: { email?: string; code?: string; new_password?: string } | null = null;
    server.use(
      http.post("*/v1/auth/password/reset/confirm/", async ({ request }) => {
        payload = (await request.json()) as {
          email: string;
          code: string;
          new_password: string;
        };
        return HttpResponse.json({ detail: "ok" });
      }),
    );
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "Sup3rStr0ng!Pwd");
    await user.click(screen.getByRole("button", { name: /^réinitialiser$/i }));

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(payload).toEqual({
      email: "toi@exemple.fr",
      code: "123456",
      new_password: "Sup3rStr0ng!Pwd",
    });
  });

  it("affiche une erreur quand le code est invalide", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByLabelText("Code de vérification"), "000000");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "Sup3rStr0ng!Pwd");
    await user.click(screen.getByRole("button", { name: /^réinitialiser$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/code invalide ou expiré/i);
    expect(screen.getByLabelText("Code de vérification")).toBeInvalid();
    expect(screen.getByLabelText("Nouveau mot de passe")).toBeValid();
  });

  it("invite à demander un autre code après le refus du nouveau mot de passe", async () => {
    const user = userEvent.setup();
    renderPage(["/mot-de-passe-oublie?email=toi%40exemple.fr"]);
    await user.click(screen.getByRole("button", { name: "J’ai déjà un code" }));
    const code = await screen.findByLabelText("Code de vérification");
    const password = screen.getByLabelText("Nouveau mot de passe");
    await user.type(code, "123456");
    await user.type(password, "weak");
    await user.click(screen.getByRole("button", { name: "Réinitialiser" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/mot de passe.*nouveau code/i);
    expect(password).toBeInvalid();
    expect(password).toHaveValue("weak");
    expect(code).toBeValid();
    await user.type(password, "Passw0rd!");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Renvoyer un code" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/si un compte/i);
    expect(password).toHaveValue("weakPassw0rd!");
    expect(code).toHaveValue("");
  });

  it("garde le mot de passe et le code valides après une panne", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/password/reset/confirm/", 503);
    renderPage(["/mot-de-passe-oublie?email=toi%40exemple.fr"]);
    await user.click(screen.getByRole("button", { name: "J’ai déjà un code" }));
    const code = await screen.findByLabelText("Code de vérification");
    const password = screen.getByLabelText("Nouveau mot de passe");
    await user.type(code, "123456");
    await user.type(password, "Sup3rStr0ng!Pwd");
    await user.click(screen.getByRole("button", { name: "Réinitialiser" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/réessaie/i);
    expect(code).toBeValid();
    expect(code).toHaveValue("123456");
    expect(password).toBeValid();
    expect(password).toHaveValue("Sup3rStr0ng!Pwd");
  });

  it("affiche un indicateur de robustesse du nouveau mot de passe", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByLabelText("Nouveau mot de passe"), "Sup3rStr0ng!Pwd");
    expect(screen.getByText(/robustesse\s*:/i)).toBeInTheDocument();
  });
});
