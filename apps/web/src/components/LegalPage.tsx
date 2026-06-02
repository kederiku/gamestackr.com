import type { LegalDocKey } from "@gamestackr/api-client";
import { PackageOpen } from "lucide-react";
import { useLegalDocument } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
import { LegalDocument } from "@/components/LegalDocument";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

interface LegalPageProps {
  docKey: LegalDocKey;
  /** Titre/description de repli pour le `<head>` tant que la donnée charge. */
  fallbackTitle: string;
}

/**
 * Page légale générique : récupère le document depuis l'API (éditable en admin),
 * gère loading / erreur, alimente les meta SEO, puis rend `<LegalDocument>`.
 */
export function LegalPage({ docKey, fallbackTitle }: LegalPageProps) {
  const { data, isLoading, isError, refetch } = useLegalDocument(docKey);

  // Hooks appelés inconditionnellement (avant les early-returns). Les meta se
  // mettent à jour quand la donnée arrive.
  useDocumentMeta({
    title: data?.title ?? fallbackTitle,
    // `|| undefined` : une description vide ("") poserait une <meta description>
    // vide (pire que pas de balise) — on laisse alors useDocumentMeta retomber
    // sur son défaut plutôt que d'émettre une description vide.
    description: data?.description || undefined,
    ogType: "article",
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="md" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        fullHeight
        icon={PackageOpen}
        title="Document indisponible"
        description="Impossible de charger cette page pour le moment. Réessaie dans un instant."
        action={
          <div className="w-48">
            <GradientButton label="Réessayer" onClick={() => void refetch()} />
          </div>
        }
      />
    );
  }

  return <LegalDocument doc={data} />;
}
