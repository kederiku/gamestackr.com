import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  trailing?: ReactNode;
}

export function Chip({ label, active = false, trailing, className, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-sm transition-colors",
        active
          ? "bg-gradient-to-r from-accent-from to-accent-to text-white"
          : "bg-bg-chip text-text hover:bg-bg-chip-active",
        className,
      )}
      {...rest}
    >
      <span>{label}</span>
      {trailing}
    </button>
  );
}
