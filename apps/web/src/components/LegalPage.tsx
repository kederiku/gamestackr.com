import type { LegalDocKey } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { LegalDocument } from "@/components/LegalDocument";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ServiceMessage } from "@/components/ServiceMessage";

interface LegalPageProps {
  docKey: LegalDocKey;
}

/**
 * Page légale générique : lit le document depuis l'API (éditable en admin),
 * gère loading / erreur, puis rend `<LegalDocument>`.
 *
 * Le `<head>` (title + description SEO) est posé par le `meta` export de chaque
 * route (SSR, au build/à la requête), à partir du MÊME document prefetché par le
 * `loader` (`prefetchLegal`) → contenu + meta dans le HTML statique, plus de
 * spinner ni d'OG générique servis aux crawlers / scrapers sociaux. En SSR la
 * donnée est déjà hydratée, donc `isLoading` est faux et `<LegalDocument>` rend
 * directement côté serveur.
 */
export function LegalPage({ docKey }: LegalPageProps) {
  const { data, isLoading, isError, refetch } = api.useLegalDocument(docKey);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Chargement du document"
        className="flex min-h-[60vh] items-center justify-center"
      >
        <LoadingSpinner size="md" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ServiceMessage
        title="Document indisponible"
        description="Impossible de charger cette page pour le moment. Réessaie dans un instant."
      >
        <PrimaryButton label="Réessayer" onClick={() => void refetch()} />
      </ServiceMessage>
    );
  }

  return <LegalDocument doc={data} />;
}
