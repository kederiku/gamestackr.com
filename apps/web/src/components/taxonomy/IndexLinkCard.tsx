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
  subtitle?: string;
}

export function IndexLinkCard({ to, icon, title, subtitle }: IndexLinkCardProps) {
  return (
    <Link
      to={to}
      className="card-interactive group flex h-full items-center gap-2 p-2.5 sm:gap-3 sm:p-3"
    >
      <div className="grid min-h-9 w-9 shrink-0 grid-cols-1 place-items-center rounded-button bg-bg-elevated py-1 text-text-muted group-hover:text-accent sm:min-h-11 sm:w-11">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere font-medium text-sm text-text group-hover:text-accent">
          {title}
        </p>
        {subtitle && (
          <p className="mt-1 wrap-anywhere text-text-dim text-xs tabular-nums">{subtitle}</p>
        )}
      </div>
    </Link>
  );
}
