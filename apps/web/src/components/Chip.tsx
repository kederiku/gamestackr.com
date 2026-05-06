import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

interface BaseChipProps {
  label: string;
  active?: boolean;
  trailing?: ReactNode;
  className?: string;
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

const CHIP_CLASS =
  "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-sm transition-colors";

function chipClass(active: boolean | undefined, extra?: string): string {
  return cn(
    CHIP_CLASS,
    active
      ? "bg-gradient-to-r from-accent-from to-accent-to text-white"
      : "bg-bg-chip text-text hover:bg-bg-chip-active",
    extra,
  );
}

export function Chip(props: ChipProps) {
  const { label, active = false, trailing, className } = props;

  if (props.to !== undefined) {
    return (
      <Link to={props.to} className={chipClass(active, className)}>
        <span>{label}</span>
        {trailing}
      </Link>
    );
  }

  // Mode bouton : on extrait les props non-Base et on les forward au button.
  const { label: _l, active: _a, trailing: _t, className: _c, to: _to, ...rest } = props;
  return (
    <button type="button" className={chipClass(active, className)} {...rest}>
      <span>{label}</span>
      {trailing}
    </button>
  );
}
