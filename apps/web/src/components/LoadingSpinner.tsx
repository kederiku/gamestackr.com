import { cn } from "@/lib/cn";

type Size = "sm" | "md" | "lg";

interface LoadingSpinnerProps {
  /** Taille du spinner. sm=24px (inline section), md=32px (bouton), lg=40px (full-page). */
  size?: Size;
  className?: string;
  /** Label accessibilité — annoncé par les screen readers. */
  label?: string;
  /** Centre verticalement le spinner sur ~60vh, comme `<EmptyState fullHeight>`.
   *  Évite le wrapper externe `flex min-h-[60vh] items-center justify-center`
   *  dupliqué dans plusieurs routes loading. */
  fullHeight?: boolean;
}

const SIZE_CLASS: Record<Size, string> = {
  sm: "size-6",
  md: "size-8",
  lg: "size-10",
};

/** Spinner circulaire commun à toutes les zones de chargement. Utilise la
 * couleur d'accent (border-accent-to) pour rester cohérent avec le brand.
 * Centralisé pour éviter de dupliquer la combinaison
 * `animate-spin rounded-full border-2 border-accent-to border-t-transparent`. */
export function LoadingSpinner({
  size = "md",
  className,
  label = "Chargement",
  fullHeight = false,
}: LoadingSpinnerProps) {
  const spinner = (
    <div
      role="status"
      aria-label={label}
      className={cn(
        "animate-spin rounded-full border-2 border-accent-to border-t-transparent",
        SIZE_CLASS[size],
        !fullHeight && className,
      )}
    />
  );
  if (!fullHeight) return spinner;
  return (
    <div className={cn("flex min-h-[60vh] items-center justify-center", className)}>{spinner}</div>
  );
}
