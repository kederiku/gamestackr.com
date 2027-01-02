import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

interface TextFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string;
}

export function TextField({
  label,
  error,
  className,
  endAction,
  ...input
}: TextFieldProps & { endAction?: ReactNode }) {
  const fieldId = useId();
  const id = input.id ?? fieldId;
  const control = (
    <input
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className={cn("field-control", className, endAction && "pr-14")}
      {...input}
    />
  );
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {endAction ? (
        <div className="relative">
          {control}
          <div className="absolute inset-y-0 right-1 flex items-center">{endAction}</div>
        </div>
      ) : (
        control
      )}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface PasswordFieldProps extends Omit<TextFieldProps, "type"> {
  autoComplete: "current-password" | "new-password";
  /** Distingue les boutons quand le formulaire demande plusieurs mots de passe. */
  visibilityTarget?: string;
}

export function PasswordField({
  visibilityTarget = "le mot de passe",
  ...input
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const fieldId = useId();
  const id = input.id ?? fieldId;
  const Icon = visible ? EyeOff : Eye;
  const action = `${visible ? "Masquer" : "Afficher"} ${visibilityTarget}`;
  return (
    <TextField
      {...input}
      id={id}
      type={visible ? "text" : "password"}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      endAction={
        <button
          type="button"
          title={action}
          aria-controls={id}
          disabled={input.disabled}
          className="flex size-11 items-center justify-center rounded-button text-text-muted transition-colors enabled:hover:bg-bg-chip enabled:hover:text-text disabled:opacity-60"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setVisible((v) => !v)}
        >
          <Icon size={ICON_SIZE.xl} aria-hidden="true" />
          <span className="sr-only">{action}</span>
        </button>
      }
    />
  );
}
