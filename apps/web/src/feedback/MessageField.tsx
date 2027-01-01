import { type ComponentProps, useId } from "react";
import { cn } from "@/lib/cn";

type MessageFieldProps = ComponentProps<"textarea"> & { label: string; error?: string };

export function MessageField({ label, error, className, ...props }: MessageFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn("field-control block resize-y", className)}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
