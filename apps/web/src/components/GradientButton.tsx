import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface GradientButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  loading?: boolean;
}

/**
 * CTA primaire — gradient brand + spinner pendant `loading`.
 *
 * WHY : bouton principal de l'app, utilisé sur les actions critiques où
 *   on veut maximiser l'attrait visuel : submit du form login, "Retour à
 *   l'accueil" sur la 404, CTA d'empty state. Le gradient accent-from →
 *   accent-to s'aligne sur l'identité brand (mêmes couleurs que le logo,
 *   les hovers de Chip active, les badges accent). Pattern shadcn/ui +
 *   button primary.
 * STRUCTURE :
 *   - Hauteur fixe `h-12` (48px — bonne hitbox tactile mobile)
 *   - `w-full` par défaut (occupe le parent — pratique dans les forms)
 *   - Gradient bg-gradient-to-br + opacity hover/active subtile
 *   - Spinner CSS pur (border accent + animate-spin) quand `loading`
 *   - A11y loading : `aria-busy`, spinner `aria-hidden`, label conservé en
 *     `sr-only` (le bouton garde son nom accessible pendant le chargement)
 *   - Auto-disable quand `loading` ou `disabled` (évite les double-clicks)
 *   - Hérite `ButtonHTMLAttributes` → accepte `type`, `onClick`, `form`, etc.
 * USAGE : `<GradientButton type="submit" label="Se connecter" loading={isPending} />`.
 * DEPS : `cn` (clsx + tailwind-merge), pas d'icône externe.
 */
export function GradientButton({
  label,
  loading,
  disabled,
  className,
  ...rest
}: GradientButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "h-12 w-full rounded-xl px-4 font-semibold text-base text-white",
        "bg-gradient-to-br from-accent-from to-accent-to",
        "transition-opacity",
        isDisabled ? "opacity-50" : "hover:opacity-90 active:opacity-80",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="inline-block size-5 animate-spin rounded-full border-2 border-white border-t-transparent"
        />
      ) : null}
      <span className={loading ? "sr-only" : undefined}>{label}</span>
    </button>
  );
}
