import { cn } from "@/lib/cn";

interface SkeletonProps {
  className?: string;
}

/**
 * Placeholder de chargement avec effet shimmer — anti-CLS et signal "ça charge".
 *
 * WHY : un dégradé clair balaye le bloc de gauche à droite en boucle (1.5s).
 *   Plus engageant que `animate-pulse` Tailwind par défaut (qui ne fait que
 *   varier l'opacité — peu visible sur dark theme). Signal clair que ça
 *   charge sans agressivité. Utilisé partout où on attend des données :
 *   `HomeRoute` (HomeSkeleton), `GameDetailSkeleton`, `CreatorSkeleton`,
 *   `StudioSkeleton`, header avatar dropdown, sticky bar count, etc.
 *   Critique pour les Core Web Vitals (CLS) : le skeleton occupe exactement
 *   la même place que le contenu final → pas de saut de layout à la résolution.
 * STRUCTURE :
 *   - Wrapper relative + overflow-hidden + bg-bg-chip (couleur "creuse")
 *   - Inner absolute inset-0 avec gradient via-bg-elevated/50 et animation
 *     `shimmer` (keyframe définie dans `apps/web/src/styles/globals.css`)
 *   - `aria-hidden="true"` : le screen reader n'annonce pas le bloc vide
 *     (le `role="status"` doit être posé par le composant parent qui décrit
 *     ce qui se charge — sinon on aurait 10 "chargement" annoncés par grille)
 * DEPS : `cn`, keyframe `shimmer` CSS globale (1.5s linéaire infinie).
 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative overflow-hidden rounded-lg bg-bg-chip", className)}
    >
      <div className="absolute inset-0 animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-bg-elevated/50 to-transparent" />
    </div>
  );
}

interface SkeletonCardProps {
  className?: string;
}

/**
 * Skeleton préformaté pour cards de jeu — cover portrait 2:3 + ligne titre.
 *
 * WHY : raccourci ergonomique. Évite de répéter la combo `<Skeleton
 *   aspect-[2/3] /><Skeleton h-3.5 w-3/4 />` dans chaque page loading
 *   (HomeSkeleton, browse SkeletonGrid, etc.). Garantit que le skeleton a
 *   exactement les mêmes proportions que `GameCard`/`GameCardGrid` post-load
 *   → zéro CLS quand le contenu remplace le skeleton.
 * STRUCTURE : flex column gap-2 — image carrée portrait + bandeau titre 3/4.
 *   Le `className` passé s'applique au wrapper extérieur pour permettre les
 *   variantes de largeur (`w-[140px]` vs `w-full`) selon le contexte.
 * USAGE : `{Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}`.
 */
export function SkeletonCard({ className }: SkeletonCardProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Skeleton className="aspect-[2/3] w-full" />
      <Skeleton className="h-3.5 w-3/4" />
    </div>
  );
}
