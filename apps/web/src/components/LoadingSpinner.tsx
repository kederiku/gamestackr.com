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

/**
 * Spinner circulaire générique — animate-spin + border accent.
 *
 * WHY : centralisé pour éviter de dupliquer la combinaison de classes
 *   `animate-spin rounded-full border-2 border-accent-to border-t-transparent`
 *   à chaque endroit où on veut un indicateur de chargement. Garantit la
 *   cohérence brand (border accent partout, pas de divergence couleur entre
 *   composants) et l'a11y (role="status" + aria-label "Chargement" annoncés
 *   par les screen readers — sans ça, l'utilisateur SR ne saurait pas que
 *   quelque chose se passe).
 * STRUCTURE :
 *   - 3 tailles preset alignées sur les contextes d'usage :
 *     - `sm` (24px) : inline section, pagination next page
 *     - `md` (32px) : bouton, état neutre
 *     - `lg` (40px) : full-page loading (route loading initial)
 *   - `fullHeight` ajoute un wrapper `flex min-h-[60vh] items-center justify-center`
 *     pour centrer verticalement (évite de dupliquer le wrapper dans les routes)
 *   - `label` paramétrable (default "Chargement") — utile pour annoncer
 *     le contexte spécifique ("Chargement des playlists...")
 * USAGE : `{isLoading ? <LoadingSpinner size="lg" fullHeight /> : null}`.
 * DEPS : `cn` (clsx + tailwind-merge).
 */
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
