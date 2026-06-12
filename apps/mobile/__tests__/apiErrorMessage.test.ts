/**
 * Tests de src/lib/apiErrorMessage.ts — extraction d'un message lisible depuis
 * une erreur API (parité avec getErrorMessage de apps/web/src/lib/toast.ts).
 *
 * Priorité vérifiée : string brut > body.detail > body.message > première
 * erreur de champ DRF (array ou string) > fallback appelant.
 */

import { ApiError } from "@/api/client";
import { apiErrorMessage } from "@/lib/apiErrorMessage";

describe("apiErrorMessage", () => {
  it("retourne la string telle quelle", () => {
    expect(apiErrorMessage("Oups", "fallback")).toBe("Oups");
  });

  it("extrait body.detail en priorité", () => {
    const err = new ApiError("Requête échouée: 400", 400, {
      detail: "Mot de passe incorrect.",
      message: "ignoré",
      email: ["ignoré aussi"],
    });
    expect(apiErrorMessage(err)).toBe("Mot de passe incorrect.");
  });

  it("extrait body.message quand detail est absent", () => {
    const err = new ApiError("Requête échouée: 400", 400, {
      message: "Action impossible.",
      email: ["ignoré"],
    });
    expect(apiErrorMessage(err)).toBe("Action impossible.");
  });

  it("extrait la première erreur de champ DRF (array de strings)", () => {
    const err = new ApiError("Requête échouée: 400", 400, {
      email: ["Cette adresse e-mail est déjà utilisée.", "Autre erreur."],
    });
    expect(apiErrorMessage(err)).toBe("Cette adresse e-mail est déjà utilisée.");
  });

  it("extrait une erreur de champ DRF en string simple", () => {
    const err = new ApiError("Requête échouée: 400", 400, {
      first_name: "Ce champ est trop long.",
    });
    expect(apiErrorMessage(err)).toBe("Ce champ est trop long.");
  });

  it("retombe sur le fallback quand le body est inexploitable", () => {
    const err = new ApiError("Requête échouée: 500", 500, { errors: [42] });
    expect(apiErrorMessage(err, "Échec de la suppression")).toBe("Échec de la suppression");
  });

  it("retombe sur le fallback pour un body null", () => {
    const err = new ApiError("Timeout après 8000ms", 0, null);
    expect(apiErrorMessage(err, "L'export a échoué")).toBe("L'export a échoué");
  });

  it("ne fait jamais fuiter le message technique d'une Error brute", () => {
    // Divergence assumée vs web : « Network request failed » ou « Requête
    // échouée: 400 » ne doivent jamais atteindre l'utilisateur.
    expect(apiErrorMessage(new Error("Network request failed"), "fallback humain")).toBe(
      "fallback humain",
    );
  });

  it("retombe sur le fallback par défaut sans second argument", () => {
    expect(apiErrorMessage(undefined)).toBe("Une erreur est survenue");
  });
});
