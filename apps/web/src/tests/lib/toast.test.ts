/**
 * Tests notify / getErrorMessage — extraction du message lisible depuis un
 * `unknown` (ApiError DRF, Error natif, string, fallback). On mocke `sonner`
 * pour capturer le message effectivement passé à `toast.error`.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import { notify } from "@/lib/toast";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

import { toast } from "sonner";

/** Récupère le message passé au dernier appel de `toast.error`. */
function lastErrorMessage(): unknown {
  const mock = toast.error as ReturnType<typeof vi.fn>;
  return mock.mock.calls.at(-1)?.[0];
}

describe("notify.error / getErrorMessage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("extrait body.detail en priorité (forme DRF { detail })", () => {
    notify.error(new ApiError("Requête échouée: 403", 403, { detail: "Accès refusé." }));
    expect(lastErrorMessage()).toBe("Accès refusé.");
  });

  it("extrait body.message si pas de detail", () => {
    notify.error(new ApiError("Requête échouée: 400", 400, { message: "Champ invalide." }));
    expect(lastErrorMessage()).toBe("Champ invalide.");
  });

  it("extrait une erreur de champ DRF { field: [msg] }", () => {
    // Cas réel : suppression de compte avec mauvais mot de passe.
    notify.error(
      new ApiError("Requête échouée: 400", 400, { password: ["Mot de passe incorrect."] }),
    );
    expect(lastErrorMessage()).toBe("Mot de passe incorrect.");
  });

  it("extrait une erreur de champ DRF non-tableau { field: msg }", () => {
    notify.error(new ApiError("Requête échouée: 400", 400, { email: "Adresse e-mail invalide." }));
    expect(lastErrorMessage()).toBe("Adresse e-mail invalide.");
  });

  it("priorise detail sur l'erreur de champ", () => {
    notify.error(
      new ApiError("Requête échouée: 400", 400, {
        detail: "Erreur globale.",
        password: ["Mot de passe incorrect."],
      }),
    );
    expect(lastErrorMessage()).toBe("Erreur globale.");
  });

  it("évite le code brut ou le détail technique du serveur", () => {
    notify.error(new ApiError("Requête échouée: 500", 500, "<html>oops</html>"));
    expect(lastErrorMessage()).toMatch(/indisponible/i);
    notify.error(new ApiError("503", 503, { detail: "Traceback" }));
    expect(lastErrorMessage()).toMatch(/indisponible/i);
  });

  it("explique une limitation temporaire", () => {
    notify.error(new ApiError("429", 429, { detail: "Request was throttled" }));
    expect(lastErrorMessage()).toMatch(/trop de demandes/i);
  });

  it("donne une piste en cas de panne réseau", () => {
    notify.error(new TypeError("Failed to fetch"));
    expect(lastErrorMessage()).toMatch(/connexion/i);
  });

  it("gère un Error natif", () => {
    notify.error(new Error("Boom"));
    expect(lastErrorMessage()).toBe("Boom");
  });

  it("gère une string brute", () => {
    notify.error("Identifiants incorrects");
    expect(lastErrorMessage()).toBe("Identifiants incorrects");
  });

  it("fallback générique pour un unknown opaque", () => {
    notify.error({ weird: true });
    expect(lastErrorMessage()).toBe("Une erreur est survenue");
  });
});
