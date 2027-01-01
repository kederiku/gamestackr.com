import { motion } from "framer-motion";
import { type InputHTMLAttributes, useId } from "react";
import { cn } from "@/lib/cn";
import { motionDuration } from "@/lib/motion";
import { useReducedMotion } from "@/lib/useReducedMotion";

const CODE_LENGTH = 6;

interface AuthOtpInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string;
  onChange: (value: string) => void;
  /**
   * Quand `true`, déclenche un micro-shake sur le conteneur du champ pour
   * signaler une soumission invalide. Le shake respecte `prefers-reduced-motion`
   * (fallback statique via `useReducedMotion`).
   */
  hasError?: boolean;
}

/**
 * Champ de saisie OTP (code TOTP à 6 chiffres) — partagé entre toutes les
 * surfaces auth : TwoFactorStep (login), verifier-email, mot-de-passe-oublie
 * (étape 2), TwoFactorSetupDialog (phase confirmation), TwoFactorReauthDialog.
 *
 * WHY : centralise la composition font-mono + text-center + text-2xl +
 *   tracking-[0.4em] + h-12 qui dérivait (0.3em vs 0.4em vs text-lg vs text-xl)
 *   entre les différentes surfaces. Un seul endroit à corriger pour toute la
 *   famille auth.
 * SHAKE : `hasError=true` → keyframes x courts (±6px, 0.35 s) sur le wrapper
 *   motion.div. Le shake se joue sur le conteneur (pas la page entière —
 *   brief produit). Respecte prefers-reduced-motion via `useReducedMotion`.
 * NOTES :
 *   - `inputMode="numeric"` + `autoComplete="one-time-code"` fixés.
 *   - `maxLength` par défaut à 6 (TOTP standard). Peut être surchargé via props.
 *   - onChange reçoit la valeur nettoyée (chiffres uniquement).
 *   - Classes additionnelles injectables via `className` (cn merge).
 */
export function AuthOtpInput({
  value,
  onChange,
  className,
  maxLength = CODE_LENGTH,
  hasError = false,
  ...props
}: AuthOtpInputProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={
        hasError && !reduceMotion
          ? {
              x: [0, -6, 6, -4, 4, 0],
              transition: { duration: motionDuration.slow, ease: "easeInOut" },
            }
          : { x: 0, transition: { duration: 0 } }
      }
    >
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-invalid={hasError}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, maxLength))}
        maxLength={maxLength}
        className={cn(
          "field-control text-center font-mono text-2xl tracking-[0.4em]",
          hasError && "border-danger/60",
          className,
        )}
        {...props}
      />
    </motion.div>
  );
}

export function AuthCodeField({ error, ...props }: AuthOtpInputProps & { error?: string }) {
  const fieldId = useId();
  const id = props.id ?? fieldId;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="field-label">
          Code de vérification
        </label>
        <span id={`${id}-hint`} className="shrink-0 text-text-dim text-xs">
          {props.maxLength ?? CODE_LENGTH} chiffres
        </span>
      </div>
      <AuthOtpInput
        {...props}
        id={id}
        hasError={Boolean(error) || props.hasError}
        aria-describedby={error ? `${id}-error` : (props["aria-describedby"] ?? `${id}-hint`)}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
