import { PASSWORD_STRENGTH_LABELS, passwordScore, passwordStrength } from "@gamestackr/utils";
import { cn } from "@/lib/cn";

interface PasswordStrengthMeterProps {
  /** Mot de passe en cours de saisie. */
  password: string;
}

/** Couleur de la barre + du libellé par niveau — tokens status-* du design
 *  system (cf. globals.css --color-status-error/success/warning). */
const LEVEL_COLOR = {
  empty: "bg-bg-divider",
  weak: "bg-danger",
  medium: "bg-warning",
  strong: "bg-success",
} as const;

const LABEL_COLOR = {
  empty: "text-text-dim",
  weak: "text-status-error",
  medium: "text-status-warning",
  strong: "text-status-success",
} as const;

/**
 * Indicateur visuel de force du mot de passe — barre 0-4 segments + libellé.
 *
 * WHY : feedback pendant la saisie (création / changement / reset de mot de
 *   passe). N'est JAMAIS une autorisation — la vraie validation reste côté
 *   serveur (`AUTH_PASSWORD_VALIDATORS`). On reflète seulement l'heuristique
 *   partagée `passwordScore`/`passwordStrength` de `@gamestackr/utils`.
 * STRUCTURE : 4 segments colorés selon le score (0-4) + un libellé FR
 *   (Faible / Moyen / Fort). N'affiche rien si le champ est vide.
 */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null;

  const level = passwordStrength(password);
  const score = passwordScore(password);
  const label = PASSWORD_STRENGTH_LABELS[level];

  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              i < score ? LEVEL_COLOR[level] : "bg-bg-divider",
            )}
          />
        ))}
      </div>
      {label ? (
        <p className={cn("mt-1.5 font-medium text-xs", LABEL_COLOR[level])}>Robustesse : {label}</p>
      ) : null}
    </div>
  );
}
