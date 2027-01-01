import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  loading?: boolean;
}

export function PrimaryButton({
  label,
  loading,
  disabled,
  className,
  ...rest
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn("action-primary min-h-12 w-full", className)}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="inline-block size-5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      <span className={loading ? "sr-only" : undefined}>{label}</span>
    </button>
  );
}
