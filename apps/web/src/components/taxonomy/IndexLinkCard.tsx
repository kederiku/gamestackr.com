/**
 * Link card horizontale des pages d'index groupées (/platforms, /age-ratings)
 * — slot icône à gauche + titre + sous-titre, hover lift + ring accent.
 *
 * WHY : classNames strictement identiques entre les anciennes `PlatformCard`
 *   et `RatingCard` (audit B4) — seuls le contenu du slot icône et les
 *   textes diffèrent. Le slot accepte indifféremment un Lucide ou une
 *   `<img>` (logo PEGI/ESRB officiel).
 * DEPS : `Link` react-router.
 */

import type { ReactNode } from "react";
import { Link } from "react-router";

interface IndexLinkCardProps {
  to: string;
  /** Contenu du carré icône (Lucide, `<img>`…). */
  icon: ReactNode;
  title: string;
  subtitle: string;
}

export function IndexLinkCard({ to, icon, title, subtitle }: IndexLinkCardProps) {
  return (
    <Link to={to} className="card-interactive group flex h-full items-center gap-3 p-3">
      <div className="grid size-11 shrink-0 place-items-center rounded-button bg-bg-elevated text-text-muted group-hover:text-accent">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere font-medium text-sm text-text">{title}</p>
        <p className="mt-1 wrap-anywhere text-text-dim text-xs">{subtitle}</p>
      </div>
    </Link>
  );
}
