import type { LegalDocKey } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { LegalDocument } from "@/components/LegalDocument";
import { RetryNotice } from "@/components/LoadMore";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ServiceMessage } from "@/components/ServiceMessage";
import { Skeleton } from "@/components/Skeleton";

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
  const { data, isLoading, isError, isPaused, refetch } = api.useLegalDocument(docKey);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Chargement du document"
        aria-busy="true"
        className="page-shell min-h-[60vh] max-w-6xl py-8 sm:py-14"
      >
        <Skeleton className="h-14 w-3/4 sm:h-20" />
        <Skeleton className="mt-5 h-4 w-44" />
        <div className="mt-8 grid gap-8 border-bg-divider border-t pt-8 lg:grid-cols-[1fr_2.4fr] lg:gap-16">
          <Skeleton className="h-12 lg:h-52" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <ServiceMessage
        title="Document indisponible"
        description="Impossible de charger cette page pour le moment. Réessaie dans un instant."
      >
        <PrimaryButton label="Réessayer" onClick={() => void refetch()} />
      </ServiceMessage>
    );
  }

  return (
    <>
      {(isError || isPaused) && (
        <div className="page-shell">
          <RetryNotice
            message="Impossible d’actualiser le document. La dernière version chargée reste accessible."
            onRetry={() => void refetch()}
          />
        </div>
      )}
      <LegalDocument doc={data} />
    </>
  );
}
