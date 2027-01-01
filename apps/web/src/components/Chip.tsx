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
  md: "min-h-9 px-3 py-1.5 text-sm gap-1.5",
  sm: "px-2 py-0.5 text-xs gap-1",
};

const CHIP_BASE =
  "inline-flex items-center whitespace-nowrap rounded-button font-medium transition-colors";

function chipClass(active: boolean | undefined, size: ChipSize, extra?: string): string {
  return cn(
    CHIP_BASE,
    SIZE_CLASSES[size],
    active
      ? "bg-accent text-on-accent hover:bg-accent-hover"
      : "bg-bg-chip text-text hover:bg-bg-chip-active",
    extra,
  );
}

/** Le mode lien conserve une vraie destination, le mode bouton transmet les événements. */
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
