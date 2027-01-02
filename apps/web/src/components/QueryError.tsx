import { RefreshCw, ServerOff } from "lucide-react";
import { EmptyState } from "./EmptyState";

interface QueryErrorProps {
  title: string;
  description?: string;
  fullHeight?: boolean;
  onRetry: () => void;
}

/** Réessayer uniquement la requête concernée pour garder les filtres et la navigation. */
export function QueryError({ title, description, fullHeight, onRetry }: QueryErrorProps) {
  return (
    <EmptyState
      icon={ServerOff}
      tone="error"
      title={title}
      description={
        description ?? "Les données sont temporairement indisponibles. Réessaie dans un instant."
      }
      fullHeight={fullHeight}
      action={
        <button type="button" className="action-secondary" onClick={() => onRetry()}>
          <RefreshCw size={16} aria-hidden /> Réessayer
        </button>
      }
    />
  );
}
