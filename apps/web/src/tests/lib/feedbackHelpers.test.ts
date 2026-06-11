/**
 * Tests unitaires des helpers feedback de packages/api-client :
 * `submitWithFormToken`, `isFormTokenError`, `feedbackErrorMessage` et
 * `waitForFormTokenAge`. Le flow end-to-end est couvert par
 * tests/routes/contact.test.tsx ; ce fichier cible les branches mortes
 * des primitives (token non chargé, refetch sans token, re-échec, etc.).
 */

import {
  ApiError,
  type FormTokenQueryLike,
  feedbackErrorMessage,
  isFormTokenError,
  submitWithFormToken,
  waitForFormTokenAge,
} from "@gamestackr/api-client";
import { FEEDBACK_FORM_MIN_AGE_MS } from "@gamestackr/constants";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// waitForFormTokenAge
// ---------------------------------------------------------------------------

describe("waitForFormTokenAge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("no-op si issuedAt + FEEDBACK_FORM_MIN_AGE_MS ≤ Date.now() (token déjà assez vieux)", async () => {
    // Le token a été émis il y a plus longtemps que le délai minimal
    const issuedAt = Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000;
    const promise = waitForFormTokenAge(issuedAt);
    // Résout immédiatement — pas besoin d'avancer l'horloge
    await expect(promise).resolves.toBeUndefined();
  });

  it("attend le reliquat si le token est trop récent", async () => {
    const issuedAt = Date.now(); // vient d'être émis
    const promise = waitForFormTokenAge(issuedAt);
    let resolved = false;
    promise.then(() => {
      resolved = true;
    });

    // Avant le délai : pas encore résolu
    vi.advanceTimersByTime(FEEDBACK_FORM_MIN_AGE_MS - 100);
    await Promise.resolve(); // flush microtasks
    expect(resolved).toBe(false);

    // Après le délai : résolu
    vi.advanceTimersByTime(200);
    await Promise.resolve();
    expect(resolved).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// isFormTokenError
// ---------------------------------------------------------------------------

describe("isFormTokenError", () => {
  it("true si ApiError 400 avec 'form_token' dans le body", () => {
    const error = new ApiError("Bad request", 400, { form_token: ["Token expiré."] });
    expect(isFormTokenError(error)).toBe(true);
  });

  it("false si ApiError 400 SANS 'form_token' dans le body", () => {
    const error = new ApiError("Bad request", 400, { message: ["Champ requis."] });
    expect(isFormTokenError(error)).toBe(false);
  });

  it("false si ApiError 429 (throttle, même avec form_token hypothétique)", () => {
    const error = new ApiError("Too many requests", 429, { form_token: ["throttled"] });
    expect(isFormTokenError(error)).toBe(false);
  });

  it("false si erreur Error simple (pas ApiError)", () => {
    expect(isFormTokenError(new Error("réseau"))).toBe(false);
  });

  it("false si body est null", () => {
    const error = new ApiError("Bad request", 400, null);
    expect(isFormTokenError(error)).toBe(false);
  });

  it("false si body est une chaîne", () => {
    const error = new ApiError("Bad request", 400, "form_token error");
    expect(isFormTokenError(error)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// feedbackErrorMessage
// ---------------------------------------------------------------------------

describe("feedbackErrorMessage", () => {
  it("429 → message throttle", () => {
    const error = new ApiError("Too many requests", 429, {});
    expect(feedbackErrorMessage(error)).toBe("Trop de tentatives. Réessaie dans un moment.");
  });

  it("400 avec champ 'email' → message e-mail ciblé", () => {
    const error = new ApiError("Bad request", 400, { email: ["Invalide."] });
    expect(feedbackErrorMessage(error)).toBe("Adresse e-mail invalide.");
  });

  it("400 avec champ 'name' → message nom ciblé", () => {
    const error = new ApiError("Bad request", 400, { name: ["Trop long."] });
    expect(feedbackErrorMessage(error)).toBe("Le nom est trop long (100 caractères max).");
  });

  it("400 avec champ 'subject' → message sujet ciblé", () => {
    const error = new ApiError("Bad request", 400, { subject: ["Trop long."] });
    expect(feedbackErrorMessage(error)).toBe("Le sujet est trop long (200 caractères max).");
  });

  it("400 avec champ 'message' → message texte ciblé", () => {
    const error = new ApiError("Bad request", 400, { message: ["Trop long."] });
    expect(feedbackErrorMessage(error)).toBe("Le message est trop long.");
  });

  it("400 avec champ 'category' → message catégorie ciblé", () => {
    const error = new ApiError("Bad request", 400, { category: ["Invalide."] });
    expect(feedbackErrorMessage(error)).toBe("Catégorie de signalement invalide.");
  });

  it("400 sans champ connu → message générique", () => {
    const error = new ApiError("Bad request", 400, { unknown_field: ["erreur"] });
    expect(feedbackErrorMessage(error)).toBe("L'envoi a échoué. Réessaie dans un moment.");
  });

  it("500 → message générique", () => {
    const error = new ApiError("Server error", 500, {});
    expect(feedbackErrorMessage(error)).toBe("L'envoi a échoué. Réessaie dans un moment.");
  });

  it("Error simple (pas ApiError) → message générique", () => {
    expect(feedbackErrorMessage(new Error("réseau"))).toBe(
      "L'envoi a échoué. Réessaie dans un moment.",
    );
  });
});

// ---------------------------------------------------------------------------
// submitWithFormToken — branches mortes
// ---------------------------------------------------------------------------

describe("submitWithFormToken", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Construit un tokenQuery avec issuedAt assez vieux pour passer le time-trap. */
  function makeTokenQuery(
    token: string | undefined,
    overrides: Partial<FormTokenQueryLike> = {},
  ): FormTokenQueryLike {
    return {
      data: token ? { token } : undefined,
      // Émis il y a plus longtemps que le délai minimal → waitForFormTokenAge no-op
      dataUpdatedAt: Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000,
      refetch: vi.fn().mockResolvedValue({
        data: undefined,
        dataUpdatedAt: Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000,
      }),
      ...overrides,
    };
  }

  it("soumission nominale : appelle submit avec le token courant", async () => {
    const tokenQuery = makeTokenQuery("tok-ok");
    const submit = vi.fn().mockResolvedValue({ id: 1 });

    const result = await submitWithFormToken(tokenQuery, submit);

    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith("tok-ok");
    expect(result).toEqual({ id: 1 });
  });

  it("token pas encore chargé (data undefined) → refetch bloquant puis soumission", async () => {
    const freshToken = "fresh-tok";
    const tokenQuery = makeTokenQuery(undefined, {
      refetch: vi.fn().mockResolvedValue({
        data: { token: freshToken },
        dataUpdatedAt: Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000,
      }),
    });
    const submit = vi.fn().mockResolvedValue({ id: 2 });

    const result = await submitWithFormToken(tokenQuery, submit);

    expect(tokenQuery.refetch).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(freshToken);
    expect(result).toEqual({ id: 2 });
  });

  it("refetch qui ne renvoie toujours pas de token → throw 'Form token unavailable'", async () => {
    const tokenQuery = makeTokenQuery(undefined, {
      refetch: vi.fn().mockResolvedValue({
        data: undefined,
        dataUpdatedAt: Date.now(),
      }),
    });
    const submit = vi.fn();

    await expect(submitWithFormToken(tokenQuery, submit)).rejects.toThrow("Form token unavailable");
    expect(submit).not.toHaveBeenCalled();
  });

  it("erreur non-token (500) → pas de refetch, throw direct", async () => {
    const serverError = new ApiError("Server error", 500, {});
    const tokenQuery = makeTokenQuery("tok-ok");
    const submit = vi.fn().mockRejectedValue(serverError);

    await expect(submitWithFormToken(tokenQuery, submit)).rejects.toBe(serverError);
    // Pas de refetch pour une erreur qui n'est pas un form_token error
    expect(tokenQuery.refetch).not.toHaveBeenCalled();
  });

  it("token périmé (400 form_token) → refetch + UNE re-soumission avec le nouveau token", async () => {
    const tokenError = new ApiError("Bad request", 400, { form_token: ["Expiré."] });
    const freshToken = "new-tok";
    const tokenQuery = makeTokenQuery("old-tok", {
      refetch: vi.fn().mockResolvedValue({
        data: { token: freshToken },
        dataUpdatedAt: Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000,
      }),
    });

    let callCount = 0;
    const submit = vi.fn().mockImplementation(async (tok: string) => {
      callCount++;
      if (callCount === 1) throw tokenError;
      return { id: 3, token_used: tok };
    });

    const result = await submitWithFormToken(tokenQuery, submit);

    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit).toHaveBeenNthCalledWith(1, "old-tok");
    expect(submit).toHaveBeenNthCalledWith(2, freshToken);
    expect(result).toMatchObject({ id: 3, token_used: freshToken });
  });

  it("token périmé + refetch sans token → rethrow de l'erreur ORIGINALE", async () => {
    const tokenError = new ApiError("Bad request", 400, { form_token: ["Expiré."] });
    const tokenQuery = makeTokenQuery("old-tok", {
      refetch: vi.fn().mockResolvedValue({
        data: undefined,
        dataUpdatedAt: Date.now(),
      }),
    });
    const submit = vi.fn().mockRejectedValue(tokenError);

    await expect(submitWithFormToken(tokenQuery, submit)).rejects.toBe(tokenError);
  });

  it("re-échec après la re-soumission unique → l'erreur remonte (pas de 3e tentative)", async () => {
    const tokenError = new ApiError("Bad request", 400, { form_token: ["Expiré."] });
    const secondError = new ApiError("Bad request", 400, { form_token: ["Toujours invalide."] });
    const tokenQuery = makeTokenQuery("tok-1", {
      refetch: vi.fn().mockResolvedValue({
        data: { token: "tok-2" },
        dataUpdatedAt: Date.now() - FEEDBACK_FORM_MIN_AGE_MS - 1000,
      }),
    });

    let callCount = 0;
    const submit = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) throw tokenError;
      throw secondError;
    });

    await expect(submitWithFormToken(tokenQuery, submit)).rejects.toBe(secondError);
    expect(submit).toHaveBeenCalledTimes(2);
  });
});
