import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface GradientButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  loading?: boolean;
}

export function GradientButton({
  label,
  loading,
  disabled,
  className,
  ...rest
}: GradientButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type="button"
      disabled={isDisabled}
      className={cn(
        "h-12 w-full rounded-xl px-4 font-semibold text-base text-white",
        "bg-gradient-to-br from-accent-from to-accent-to",
        "transition-opacity",
        isDisabled ? "opacity-50" : "hover:opacity-90 active:opacity-80",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span className="inline-block size-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
      ) : (
        label
      )}
    </button>
  );
}
