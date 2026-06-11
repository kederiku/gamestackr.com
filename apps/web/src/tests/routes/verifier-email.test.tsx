/**
 * Tests de l'écran de vérification d'e-mail PAR CODE (/verifier-email?email=...).
 *
 * La redirection post-succès (`navigate("/login")`) touche le bug rr7+jsdom
 * AbortSignal — on assert donc sur l'effet observable (appel API avec le bon
 * payload), pas sur le rendu de la destination (cf. auth-flows.test.tsx).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import VerifierEmailRoute from "@/routes/verifier-email";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

function renderPage(initialEntries: string[]) {
  return renderRoute([{ path: "/verifier-email", Component: VerifierEmailRoute }], {
    initialEntries,
  });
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

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    await user.click(screen.getByRole("button", { name: /^vérifier$/i }));

    await waitFor(() => expect(payload).toEqual({ email: "toi@exemple.fr", code: "123456" }));
  });

  it("affiche une erreur quand le code est invalide", async () => {
    const user = userEvent.setup();
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);

    await user.type(screen.getByPlaceholderText("123456"), "000000");
    await user.click(screen.getByRole("button", { name: /^vérifier$/i }));

    await waitFor(() => expect(screen.getByText(/code invalide ou expiré/i)).toBeInTheDocument());
  });

  it("propose un renvoi de code et applique un cooldown au clic", async () => {
    const user = userEvent.setup();
    renderPage(["/verifier-email?email=toi%40exemple.fr"]);

    await user.click(screen.getByRole("button", { name: /renvoyer un code/i }));

    // Le bouton devient désactivé pendant le cooldown. Le compteur est dans
    // un <span> enfant — le nom accessible contient "Renvoyer un code" suivi
    // du nombre de secondes (ex. "Renvoyer un code 30s").
    await waitFor(() => {
      const btn = screen.getByRole("button", { name: /renvoyer un code/i });
      expect(btn).toBeDisabled();
    });
  });
});
