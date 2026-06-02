/**
 * Tests de la landing de vérification d'e-mail (/verifier-email?token=...).
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import VerifierEmailRoute from "@/routes/verifier-email";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("VerifierEmailRoute", () => {
  it("active le compte et affiche le succès quand le token est valide", async () => {
    renderRoute([{ path: "/verifier-email", Component: VerifierEmailRoute }], {
      initialEntries: ["/verifier-email?token=valid-token"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /adresse vérifiée/i })).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: /se connecter/i })).toHaveAttribute("href", "/login");
  });

  it("affiche une erreur si le token est invalide", async () => {
    server.use(
      http.post("*/v1/auth/verify-email/", () =>
        HttpResponse.json({ detail: "invalide" }, { status: 400 }),
      ),
    );
    renderRoute([{ path: "/verifier-email", Component: VerifierEmailRoute }], {
      initialEntries: ["/verifier-email?token=bad"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /invalide ou expiré/i })).toBeInTheDocument(),
    );
  });

  it("affiche une erreur si aucun token n'est fourni", () => {
    renderRoute([{ path: "/verifier-email", Component: VerifierEmailRoute }], {
      initialEntries: ["/verifier-email"],
    });
    expect(screen.getByRole("heading", { name: /invalide ou expiré/i })).toBeInTheDocument();
  });
});
