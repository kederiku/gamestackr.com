/**
 * Tests packages/api-client — ApiError + retryPolicy.
 *
 * retryPolicy est la politique de retry des QueryClient web (root.tsx) ET mobile
 * (_layout.tsx) — une régression ici ferait boucler tous les 404/403 ou ignorer
 * les erreurs réseau transitoires.
 */

import { ApiError, retryPolicy } from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// ApiError
// ---------------------------------------------------------------------------

describe("ApiError", () => {
  it("expose name='ApiError', status et body", () => {
    const err = new ApiError("Not Found", 404, { detail: "not found" });
    expect(err.name).toBe("ApiError");
    expect(err.status).toBe(404);
    expect(err.body).toEqual({ detail: "not found" });
  });

  it("message est accessible via .message (héritage Error)", () => {
    const err = new ApiError("Forbidden", 403, null);
    expect(err.message).toBe("Forbidden");
  });

  it("instanceof ApiError fonctionne (discriminant utilisé par retryPolicy/toasts)", () => {
    const err = new ApiError("Server Error", 500, null);
    expect(err instanceof ApiError).toBe(true);
    expect(err instanceof Error).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// retryPolicy
// ---------------------------------------------------------------------------

describe("retryPolicy", () => {
  // Erreurs 4xx déterministes → pas de retry
  it("retourne false pour ApiError 400 quel que soit failureCount", () => {
    const err = new ApiError("Bad Request", 400, null);
    expect(retryPolicy(0, err)).toBe(false);
    expect(retryPolicy(1, err)).toBe(false);
    expect(retryPolicy(2, err)).toBe(false);
  });

  it("retourne false pour ApiError 401", () => {
    expect(retryPolicy(0, new ApiError("Unauthorized", 401, null))).toBe(false);
  });

  it("retourne false pour ApiError 403", () => {
    expect(retryPolicy(0, new ApiError("Forbidden", 403, null))).toBe(false);
  });

  it("retourne false pour ApiError 404", () => {
    expect(retryPolicy(0, new ApiError("Not Found", 404, null))).toBe(false);
  });

  it("retourne false pour ApiError 451 (raisons légales)", () => {
    expect(retryPolicy(0, new ApiError("Unavailable For Legal Reasons", 451, null))).toBe(false);
  });

  it("retourne false pour ApiError 499 (bord haut de la plage 4xx)", () => {
    expect(retryPolicy(0, new ApiError("Client Error", 499, null))).toBe(false);
    expect(retryPolicy(1, new ApiError("Client Error", 499, null))).toBe(false);
  });

  // ApiError 399 est hors de la plage 4xx → doit être retryé
  it("retourne true pour ApiError 399 (hors plage 4xx) à failureCount < 2", () => {
    const err = new ApiError("Custom", 399, null);
    expect(retryPolicy(0, err)).toBe(true);
    expect(retryPolicy(1, err)).toBe(true);
  });

  it("retourne false pour ApiError 399 à failureCount >= 2", () => {
    expect(retryPolicy(2, new ApiError("Custom", 399, null))).toBe(false);
  });

  // Erreurs 5xx → retry jusqu'à 2 tentatives
  it("retourne true pour ApiError 500 à failureCount 0 et 1", () => {
    const err = new ApiError("Server Error", 500, null);
    expect(retryPolicy(0, err)).toBe(true);
    expect(retryPolicy(1, err)).toBe(true);
  });

  it("retourne false pour ApiError 500 à failureCount 2 (max 2 tentatives)", () => {
    expect(retryPolicy(2, new ApiError("Server Error", 500, null))).toBe(false);
  });

  it("retourne true pour ApiError 503 à failureCount < 2", () => {
    const err = new ApiError("Service Unavailable", 503, null);
    expect(retryPolicy(0, err)).toBe(true);
    expect(retryPolicy(1, err)).toBe(true);
  });

  // Erreurs non-ApiError (réseau, TypeError) → retry jusqu'à failureCount < 2
  it("retourne true pour une erreur réseau (TypeError) à failureCount < 2", () => {
    const networkErr = new TypeError("Failed to fetch");
    expect(retryPolicy(0, networkErr)).toBe(true);
    expect(retryPolicy(1, networkErr)).toBe(true);
  });

  it("retourne false pour une erreur réseau à failureCount >= 2", () => {
    expect(retryPolicy(2, new TypeError("Failed to fetch"))).toBe(false);
  });

  it("retourne true pour une Error générique à failureCount < 2", () => {
    expect(retryPolicy(0, new Error("Unknown error"))).toBe(true);
    expect(retryPolicy(1, new Error("Unknown error"))).toBe(true);
  });

  it("retourne false pour une Error générique à failureCount >= 2", () => {
    expect(retryPolicy(2, new Error("Unknown error"))).toBe(false);
  });
});
