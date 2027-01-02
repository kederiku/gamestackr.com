import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  loading?: boolean;
  loadingLabel?: string;
}

export function PrimaryButton({
  label,
  loading,
  loadingLabel,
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
      aria-label={loading && loadingLabel ? label : undefined}
      className={cn(
        "action-primary min-h-12 w-full",
        loading && "disabled:cursor-wait disabled:opacity-90",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      <span>{loading && loadingLabel ? loadingLabel : label}</span>
    </button>
  );
}
