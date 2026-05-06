import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Centre verticalement le contenu sur ~60vh. Pratique pour les routes
   *  d'erreur "introuvable" qui veulent occuper l'écran sans un wrapper
   *  externe `flex min-h-[60vh] items-center justify-center` dupliqué. */
  fullHeight?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  fullHeight = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-8 py-16",
        fullHeight && "min-h-[60vh]",
      )}
    >
      <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-bg-elevated">
        <Icon size={36} className="text-text-muted" strokeWidth={1.5} />
      </div>
      <h3 className="text-center font-semibold text-lg text-text">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-sm text-center text-sm text-text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
