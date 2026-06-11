import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

type ChipSize = "sm" | "md";

interface BaseChipProps {
  label: string;
  active?: boolean;
  trailing?: ReactNode;
  className?: string;
  /** "md" (défaut) : taille standard utilisée dans browse/home/fiche jeu.
   *  "sm" : taille compacte pour la sidebar méta de la fiche jeu — économise
   *  la largeur quand on a 5+ chips dans une colonne 320px. */
  size?: ChipSize;
}

interface ChipButtonProps
  extends BaseChipProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseChipProps> {
  to?: undefined;
}

interface ChipLinkProps extends BaseChipProps {
  /** Quand fourni, le chip est rendu comme `<Link to={to}>` (vraie ancre :
   *  ouvre en nouvel onglet via middle-click, crawlable par les bots). */
  to: string;
}

export type ChipProps = ChipButtonProps | ChipLinkProps;

const SIZE_CLASSES: Record<ChipSize, string> = {
  md: "px-3 py-1.5 text-sm gap-1.5",
  sm: "px-2 py-0.5 text-xs gap-1",
};

const CHIP_BASE =
  "inline-flex items-center whitespace-nowrap rounded-pill font-medium transition-colors";

function chipClass(active: boolean | undefined, size: ChipSize, extra?: string): string {
  return cn(
    CHIP_BASE,
    SIZE_CLASSES[size],
    active
      ? "bg-gradient-to-r from-accent-from to-accent-to text-white"
      : "bg-bg-chip text-text hover:bg-bg-chip-active",
    extra,
  );
}

/**
 * Chip polymorphe — rendu `<button>` ou `<Link>` selon les props.
 *
 * WHY : pattern omniprésent (filtres browse, méta sidebar fiche jeu, hubs
 *   taxonomies, breadcrumbs). Discriminé par la présence de `to` : c'est
 *   un type union safe sans `as` ni type assertion :
 *     - `to` présent → render `<Link>` (vraie ancre HTML)
 *     - `to` absent → render `<button>` (action click pure)
 *   Le rendu `<Link>` permet le middle-click "ouvrir dans nouvel onglet",
 *   le copier-coller d'URL, et le crawl SEO (chip lien indexable). Le rendu
 *   `<button>` permet l'action onClick (toggle filter, etc.).
 * STRUCTURE :
 *   - `BaseChipProps` (label, active, trailing, className, size)
 *   - `ChipButtonProps extends BaseChipProps & ButtonHTMLAttributes` (mode button)
 *   - `ChipLinkProps extends BaseChipProps` avec `to: string` obligatoire
 *   - `ChipProps = ChipButtonProps | ChipLinkProps` (union discriminé)
 *   - Helper `chipClass()` : combinatoire size + active + className
 *   - 2 tailles preset :
 *     - `md` (default) : 32px h, px-3, gap-1.5 — standard browse/home/fiche
 *     - `sm` : 24px h, px-2, gap-1 — sidebar méta fiche jeu (économise width)
 *   - 2 états visuels :
 *     - `active=true` : gradient brand (from-accent-from to-accent-to)
 *     - `active=false` : bg-bg-chip + hover:bg-bg-chip-active
 *   - `trailing` slot : icône X pour les filtres actifs, badge count, etc.
 * USAGE : `<Chip label="RPG" to="/genres/rpg" />` (link), `<Chip label="Action"
 *   active onClick={toggle} trailing={<X size={14} />} />` (button toggle).
 * DEPS : `cn`, `react-router` Link, type `ButtonHTMLAttributes` natif.
 */
export function Chip(props: ChipProps) {
  const { label, active = false, trailing, className, size = "md" } = props;

  if (props.to !== undefined) {
    return (
      <Link to={props.to} className={chipClass(active, size, className)}>
        <span>{label}</span>
        {trailing}
      </Link>
    );
  }

  // Mode bouton : on extrait les props non-Base et on les forward au button.
  const { label: _l, active: _a, trailing: _t, className: _c, to: _to, size: _s, ...rest } = props;
  return (
    <button
      type="button"
      aria-pressed={active}
      className={chipClass(active, size, className)}
      {...rest}
    >
      <span>{label}</span>
      {trailing}
    </button>
  );
}
