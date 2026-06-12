/**
 * Parsing des erreurs de `POST /v1/auth/register/` en messages par champ,
 * prêts à afficher sous chaque input du formulaire d'inscription (web + mobile).
 *
 * WHY : factorise la logique partagée web/mobile pour traduire le corps d'erreur
 *   DRF (`{ "username": [...], "non_field_errors": [...] }`) en messages ciblés,
 *   tout en gardant une politique de sécurité unique.
 *
 * SÉCURITÉ (anti-énumération + défense en profondeur) :
 *   - `email` : on n'affiche JAMAIS le message renvoyé par le backend, mais un
 *     message FIXE générique. Même si un changement backend ré-introduisait un
 *     « un compte existe déjà avec cet e-mail », le formulaire ne l'échoerait
 *     pas → impossible de découvrir quelles adresses sont inscrites via l'UI.
 *     (Le backend ne renvoie de toute façon plus d'erreur d'unicité d'e-mail :
 *     il répond 200 que l'adresse existe ou non.)
 *   - `username` / `password` : messages backend affichés tels quels. Ils sont
 *     utiles (« nom déjà pris », « mot de passe trop courant ») et non sensibles
 *     — l'existence d'un nom d'utilisateur est publique.
 */

export interface RegisterFieldErrors {
  /** Erreur sous le champ « Nom d'utilisateur » (message backend tel quel). */
  username?: string;
  /** Erreur sous le champ « Adresse e-mail » (message FIXE, jamais le backend). */
  email?: string;
  /** Erreur sous le champ « Mot de passe » (validateurs Django). */
  password?: string;
  /** Erreur sur la case de consentement CGU/confidentialité. */
  terms?: string;
  /** Message global quand rien n'est mappable à un champ (throttle, 5xx…). */
  general?: string;
}

const GENERIC = "Inscription impossible. Vérifie tes informations et réessaie.";
const EMAIL_GENERIC = "Adresse e-mail invalide.";
const TERMS_GENERIC = "Tu dois accepter les CGU et la politique de confidentialité.";
const THROTTLED = "Trop de tentatives. Réessaie dans une minute.";

/** Premier message exploitable d'une valeur DRF (chaîne ou liste de chaînes). */
function firstString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const first = value.find((item): item is string => typeof item === "string");
    return first;
  }
  return undefined;
}

/**
 * Traduit `(status, body)` d'une `ApiError` d'inscription en erreurs par champ.
 * Ne lève jamais ; renvoie au minimum un `general` quand rien n'est exploitable.
 */
export function parseRegisterErrors(status: number, body: unknown): RegisterFieldErrors {
  if (status === 429) return { general: THROTTLED };
  if (status >= 500) return { general: GENERIC };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { general: GENERIC };
  }

  const b = body as Record<string, unknown>;
  const result: RegisterFieldErrors = {};

  const username = firstString(b.username);
  if (username) result.username = username;

  // E-mail : message FIXE, jamais le backend (anti-énumération).
  if (b.email != null) result.email = EMAIL_GENERIC;

  // Les validateurs de mot de passe (Django) remontent en `non_field_errors`
  // (appelés dans `RegisterSerializer.validate()`), pas sous un champ
  // `password`. COUPLAGE : c'est aujourd'hui la SEULE source de
  // `non_field_errors` côté register ; si une validation cross-champ est
  // ajoutée à `validate()` côté API, revoir ce mapping (son message
  // s'afficherait à tort sous « Mot de passe »).
  const password = firstString(b.password) ?? firstString(b.non_field_errors);
  if (password) result.password = password;

  if (b.accept_terms != null) result.terms = TERMS_GENERIC;

  // Aucun champ reconnu (ex. `{ detail: ... }`) → message global.
  if (!result.username && !result.email && !result.password && !result.terms) {
    result.general = firstString(b.detail) ?? GENERIC;
  }

  return result;
}
