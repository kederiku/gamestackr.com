import { ServerCrash } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { QueryError } from "@/components/QueryError";
import { KIND_INDEX_LABELS, type TaxonomyKind } from "@/lib/taxonomyHub";

interface IndexLoadErrorProps {
  kind: TaxonomyKind;
  onRetry?: () => void;
}

export function IndexLoadError({ kind, onRetry }: IndexLoadErrorProps) {
  const message = {
    title: "Erreur de chargement",
    description: `Impossible de charger la liste des ${KIND_INDEX_LABELS[kind].toLowerCase()}.`,
    fullHeight: true,
  };
  return onRetry ? (
    <QueryError {...message} onRetry={onRetry} />
  ) : (
    <EmptyState {...message} icon={ServerCrash} tone="error" />
  );
}
