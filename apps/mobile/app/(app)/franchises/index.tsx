import type { Franchise } from "@gamestackr/api-client";
import { useMemo } from "react";
import { api } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";
import { FranchiseIndexRow } from "@/components/taxonomy/FranchiseIndexRow";

/** Recherche : nom uniquement (pas d'icontains d'année, trompeur) — même
 *  matcher que le web (FranchisesIndexPage). Config au niveau module =
 *  référence stable pour les memos de useTaxonomyIndexFilter. */
const SEARCH = {
  placeholder: "Rechercher une franchise…",
  matcher: (f: Franchise & { slug: string }, q: string): boolean =>
    f.name.toLowerCase().includes(q),
};

const renderFranchiseRow = (franchise: Franchise & { slug: string }) => (
  <FranchiseIndexRow franchise={franchise} />
);

/** Index /franchises riche — mirror pragmatique de la FranchisesIndexPage
 *  web : stats hero (franchises / jeux / amplitude d'années), recherche
 *  client-side, section Top et rows badge initiale + year range + compteur. */
export default function FranchisesIndexScreen() {
  const { data, isLoading, isError } = api.useFranchises();

  // Stats hero (parité web) : nb franchises + total jeux + années couvertes
  // (max(last_release_year) − min(first_release_year)). Skip gracieux des
  // stats à 0 ; undefined si liste vide.
  const heroStats = useMemo(() => {
    const withSlug = (data ?? []).filter((f) => Boolean(f.slug));
    if (withSlug.length === 0) return undefined;
    const totalGames = withSlug.reduce((acc, f) => acc + (f.games_count ?? 0), 0);
    const yearsValid = withSlug
      .flatMap((f) => [f.first_release_year, f.last_release_year])
      .filter((y): y is number => y != null && y > 0);
    const yearsCovered =
      yearsValid.length > 0 ? Math.max(...yearsValid) - Math.min(...yearsValid) : 0;
    return [
      { value: withSlug.length, label: "Franchises" },
      ...(totalGames > 0 ? [{ value: totalGames, label: "Jeux liés" }] : []),
      ...(yearsCovered > 0 ? [{ value: yearsCovered, label: "Années" }] : []),
    ];
  }, [data]);

  return (
    <TaxonomyIndexScreen
      taxonomyKind="franchises"
      items={data}
      isLoading={isLoading}
      isError={isError}
      search={SEARCH}
      topTitle="Top franchises"
      heroStats={heroStats}
      renderRowContent={renderFranchiseRow}
    />
  );
}
