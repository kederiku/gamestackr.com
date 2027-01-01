import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  fullHeight?: boolean;
  tone?: "neutral" | "error";
}

/** La pile de jaquettes distingue l’absence de contenu d’un échec.
 * Seul le message est annoncé, les actions restent en dehors de la région live. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  fullHeight = false,
  tone = "neutral",
}: EmptyStateProps) {
  const Heading = fullHeight ? "h1" : "h3";
  const failed = tone === "error";
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center justify-center px-4 py-10 text-center sm:px-8 sm:py-16",
        fullHeight && "min-h-[60vh]",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "relative isolate mb-6 grid size-16 place-items-center",
          failed ? "text-status-error" : "text-accent",
        )}
      >
        <span className="absolute inset-0 -z-10 -rotate-12 rounded-card border border-current/25 bg-bg-elevated" />
        <span className="absolute inset-0 -z-10 rotate-6 rounded-card border border-current/40 bg-bg-card" />
        <span
          className={cn(
            "grid size-full place-items-center rounded-card border border-current/30 bg-bg-elevated",
            failed ? "bg-status-error/10" : "bg-accent-muted",
          )}
        >
          <Icon size={30} strokeWidth={1.75} />
        </span>
      </div>
      <div role={failed ? "alert" : "status"} className="max-w-full wrap-anywhere">
        <Heading className="h-display-lg text-text">{title}</Heading>
        {description && (
          <p className="mx-auto mt-2 max-w-sm text-pretty text-sm text-text-muted leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-5 max-w-full">{action}</div>}
    </div>
  );
}
