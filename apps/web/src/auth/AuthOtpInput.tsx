import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface AuthOtpInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string;
  onChange: (value: string) => void;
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
  maxLength = 6,
  ...props
}: AuthOtpInputProps) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, maxLength))}
      maxLength={maxLength}
      placeholder="123456"
      className={cn(
        "h-12 w-full rounded-card border border-bg-divider bg-bg-card px-4 text-center font-mono text-2xl text-text tracking-[0.4em] outline-none placeholder:text-text-dim placeholder:tracking-normal focus:border-accent-to",
        className,
      )}
      {...props}
    />
  );
}
