import { ServerCrash } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { KIND_INDEX_LABELS, type TaxonomyKind } from "@/lib/taxonomyHub";

interface IndexLoadErrorProps {
  kind: TaxonomyKind;
  onRetry?: () => void;
}

export function IndexLoadError({ kind, onRetry }: IndexLoadErrorProps) {
  return (
    <div role="alert">
      <EmptyState
        icon={ServerCrash}
        title="Erreur de chargement"
        description={`Impossible de charger la liste des ${KIND_INDEX_LABELS[kind].toLowerCase()}.`}
        fullHeight
        action={
          onRetry && (
            <button type="button" className="action-secondary" onClick={() => onRetry()}>
              Réessayer
            </button>
          )
        }
      />
    </div>
  );
}
