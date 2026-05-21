import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Centre verticalement le contenu sur ~60vh. Pratique pour les routes
   *  d'erreur "introuvable" qui veulent occuper l'écran sans un wrapper
   *  externe `flex min-h-[60vh] items-center justify-center` dupliqué. */
  fullHeight?: boolean;
}

/**
 * État vide générique — icône + titre + description + action optionnelle.
 *
 * WHY : pattern réutilisé dans tous les contextes "rien à montrer" :
 *   - Browse sans résultat filtré (icône SearchX + bouton clear filtres)
 *   - Fiche jeu introuvable (404 produit, icône PackageX)
 *   - Catalogue vierge (icône PackageOpen)
 *   - Section Let's Play vide (icône Film)
 *   - Route /not-found (icône Compass)
 *   Centralise le style — un dev qui ajoute une feature trouve d'emblée la
 *   forme attendue et n'invente pas un nouvel empty state ad-hoc.
 * STRUCTURE :
 *   - Wrapper flex column centré (px-8 py-16)
 *   - Cercle bg-bg-elevated 80px avec icône Lucide centrée (stroke 1.5)
 *   - h3 titre semibold center
 *   - Description optionnelle (text-text-muted, max-w-sm, center)
 *   - Action optionnelle (slot CTA — typiquement un GradientButton ou Link)
 *   - `fullHeight` ajoute `min-h-[60vh]` pour les routes loading/erreur qui
 *     veulent occuper l'écran sans wrapper externe
 * USAGE : `<EmptyState icon={SearchX} title="Aucun jeu" description="..." action={<Button .../>} />`.
 * DEPS : `cn`, lucide `LucideIcon` type (les icônes sont passées en prop).
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  fullHeight = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-8 py-16",
        fullHeight && "min-h-[60vh]",
      )}
    >
      <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-bg-elevated">
        <Icon size={ICON_SIZE.hero} className="text-text-muted" strokeWidth={1.5} />
      </div>
      <h3 className="text-center font-semibold text-lg text-text">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-sm text-center text-sm text-text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
