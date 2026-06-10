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
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl bg-bg-elevated/50 p-3.5 ring-1 ring-bg-divider/40 transition-all hover:-translate-y-0.5 hover:bg-bg-elevated hover:ring-accent-to/40"
    >
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-bg-chip text-text-muted transition-colors group-hover:bg-bg-chip-active group-hover:text-accent-to">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm text-text">{title}</p>
        <p className="text-text-dim text-xs">{subtitle}</p>
      </div>
    </Link>
  );
}
