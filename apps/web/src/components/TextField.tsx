import { type ComponentProps, useId } from "react";
import { cn } from "@/lib/cn";

interface TextFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string;
}

export function TextField({ label, error, className, ...input }: TextFieldProps) {
  const fieldId = useId();
  const id = input.id ?? fieldId;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn("field-control", className)}
        {...input}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
