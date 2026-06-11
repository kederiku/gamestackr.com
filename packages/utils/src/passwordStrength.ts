/**
 * Estimation simple de la force d'un mot de passe — partagée web + mobile.
 *
 * Heuristique légère (longueur + variété de classes de caractères), PAS un
 * estimateur d'entropie type zxcvbn (volontairement non ajouté : poids bundle
 * injustifié pour un simple indicateur visuel). La VRAIE validation reste
 * côté serveur (`AUTH_PASSWORD_VALIDATORS` Django) — cet indicateur n'est
 * qu'un retour visuel pendant la saisie, jamais une autorisation.
 */

export type PasswordStrength = "empty" | "weak" | "medium" | "strong";

/** Score brut 0-4 (utile pour piloter une barre de progression). */
export function passwordScore(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes >= 2) score++;
  if (classes >= 3) score++;
  return Math.min(score, 4);
}

/** Niveau qualitatif dérivé du score, pour le libellé et la couleur. */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return "empty";
  const score = passwordScore(password);
  if (score <= 1) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}

/** Libellé FR de chaque niveau (web + mobile). */
export const PASSWORD_STRENGTH_LABELS: Record<PasswordStrength, string> = {
  empty: "",
  weak: "Faible",
  medium: "Moyen",
  strong: "Fort",
};
