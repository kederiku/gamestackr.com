/**
 * Tests de l'écran de vérification d'e-mail PAR CODE (/verifier-email?email=...).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import VerifierEmailRoute from "@/routes/verifier-email";
import { server } from "../msw/server";
import { mockApiError, renderRoute } from "../utils";

function renderPage(initialEntries: string[]) {
  return renderRoute(
    [
      { path: "/verifier-email", Component: VerifierEmailRoute },
      { path: "/login", element: <h1>Connexion</h1> },
    ],
    { initialEntries },
  );
}

describe("VerifierEmailRoute — vérification par code", () => {
  it("pré-remplit l'e-mail depuis le query param", () => {
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);
    expect(screen.getByDisplayValue("toi@exemple.fr")).toBeInTheDocument();
  });

  it("appelle la vérification avec { email, code } quand le code est valide", async () => {
    const user = userEvent.setup();
    let payload: { email?: string; code?: string } | null = null;
    server.use(
      http.post("*/v1/auth/verify-email/confirm/", async ({ request }) => {
        payload = (await request.json()) as { email: string; code: string };
        return HttpResponse.json({ detail: "ok" });
      }),
    );
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);

    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    await user.click(screen.getByRole("button", { name: /^vérifier$/i }));

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(payload).toEqual({ email: "toi@exemple.fr", code: "123456" });
  });

  it("affiche une erreur quand le code est invalide", async () => {
    const user = userEvent.setup();
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);

    await user.type(screen.getByLabelText("Code de vérification"), "000000");
    await user.click(screen.getByRole("button", { name: /^vérifier$/i }));

    await waitFor(() => expect(screen.getByText(/code invalide ou expiré/i)).toBeInTheDocument());
    expect(screen.getByLabelText("Code de vérification")).toBeInvalid();
    await user.clear(screen.getByLabelText("Adresse e-mail"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("permet de soumettre à nouveau le même code après une panne", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/auth/verify-email/confirm/", () => new HttpResponse(null, { status: 503 }), {
        once: true,
      }),
    );
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);
    const code = screen.getByLabelText("Code de vérification");
    const verify = screen.getByRole("button", { name: "Vérifier" });
    await user.type(code, "123456");
    await user.click(verify);
    expect(await screen.findByRole("alert")).toHaveTextContent(/réessaie/i);
    expect(code).toBeValid();
    expect(code).toHaveValue("123456");
    await user.click(verify);
    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeVisible();
  });

  it("signale un renvoi limité et conserve le code saisi", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/verify-email/request/", 429);
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);
    const code = screen.getByLabelText("Code de vérification");
    await user.type(code, "654321");
    await user.click(screen.getByRole("button", { name: "Renvoyer un code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/trop de tentatives/i);
    expect(code).toHaveValue("654321");
    expect(code).toBeValid();
  });

  it("empêche une vérification simultanée pendant le renvoi", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const sent = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post("*/v1/auth/verify-email/request/", async () => {
        await sent;
        return HttpResponse.json({});
      }),
    );
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);
    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    const resend = screen.getByRole("button", { name: "Renvoyer un code" });
    await user.click(resend);
    await waitFor(() => expect(resend).toHaveAttribute("aria-busy", "true"));
    expect(resend).toHaveAccessibleName("Renvoyer un code");
    expect(resend).toHaveTextContent(/envoi du code/i);
    expect(screen.getByRole("button", { name: "Vérifier" })).toBeDisabled();
    release();
    expect(await screen.findByRole("status")).toHaveTextContent(/si un compte/i);
  });

  it("propose un renvoi de code et applique un cooldown au clic", async () => {
    const user = userEvent.setup();
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);

    const code = screen.getByLabelText("Code de vérification");
    await user.type(code, "000000");
    await user.click(screen.getByRole("button", { name: "Vérifier" }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: /renvoyer un code/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/si un compte/i);
    expect(code).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();

    // Le bouton devient désactivé pendant le cooldown. Le compteur est dans
    // un <span> enfant — le nom accessible contient "Renvoyer un code" suivi
    // du nombre de secondes (ex. "Renvoyer un code 30s").
    await waitFor(() => {
      const btn = screen.getByRole("button", { name: /renvoyer un code/i });
      expect(btn).toBeDisabled();
    });
  });
});
