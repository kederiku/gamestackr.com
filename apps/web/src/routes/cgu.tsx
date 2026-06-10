import { canonicalUrl, LEGAL_PATHS } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { LegalPage } from "@/components/LegalPage";
import { prefetchLegal } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import type { Route } from "./+types/cgu";

/** Loader — prefetch du document (éditable en admin), déshydraté pour le SSR. */
export const loader = () => prefetchLegal("terms");

/** Head SSR : title/description du document réel (fallback si l'API a échoué). */
export function meta({ data }: Route.MetaArgs) {
  return pageMeta({
    title: data?.doc?.title ?? "Conditions générales d'utilisation",
    description: data?.doc?.description || undefined,
    canonical: canonicalUrl(LEGAL_PATHS.terms),
    ogType: "article",
  });
}

export default function CguPage({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <LegalPage docKey="terms" />
    </HydrationBoundary>
  );
}
