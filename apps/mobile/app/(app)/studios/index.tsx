import type { Company } from "@gamestackr/api-client";
import { useMemo } from "react";
import { api } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";
import { StudioIndexRow } from "@/components/taxonomy/StudioIndexRow";

/** Recherche : nom OU pays ("japon" → studios JP) — même matcher que le web
 *  (StudiosIndexPage). Config au niveau module = référence stable pour les
 *  memos de useTaxonomyIndexFilter. */
const SEARCH = {
  placeholder: "Rechercher un studio, un pays…",
  matcher: (s: Company & { slug: string }, q: string): boolean =>
    s.name.toLowerCase().includes(q) || (s.country?.name?.toLowerCase().includes(q) ?? false),
};

const renderStudioRow = (studio: Company & { slug: string }) => <StudioIndexRow studio={studio} />;

/** Index /studios riche — mirror pragmatique de la StudiosIndexPage web :
 *  stats hero (studios / jeux / pays), recherche client-side, section Top et
 *  rows à métadonnées (logo + pays + année + nb de jeux). */
export default function StudiosIndexScreen() {
  // useStudios = useCompanies filtré par has_games=true côté API.
  const { data, isLoading, isError } = api.useStudios();

  // Stats hero (parité web) : nb studios + total jeux + pays uniques (par
  // slug pays, comme le web). Skip gracieux des stats à 0 ; undefined si
  // liste vide (l'écran retombe sur le compteur simple / empty state).
  const heroStats = useMemo(() => {
    const withSlug = (data ?? []).filter((s) => Boolean(s.slug));
    if (withSlug.length === 0) return undefined;
    const totalGames = withSlug.reduce((acc, s) => acc + (s.games_count ?? 0), 0);
    const uniqueCountries = new Set(
      withSlug.map((s) => s.country?.slug).filter((slug): slug is string => Boolean(slug)),
    ).size;
    return [
      { value: withSlug.length, label: "Studios" },
      ...(totalGames > 0 ? [{ value: totalGames, label: "Jeux référencés" }] : []),
      ...(uniqueCountries > 0 ? [{ value: uniqueCountries, label: "Pays" }] : []),
    ];
  }, [data]);

  return (
    <TaxonomyIndexScreen
      taxonomyKind="studios"
      items={data}
      isLoading={isLoading}
      isError={isError}
      search={SEARCH}
      topTitle="Top studios"
      heroStats={heroStats}
      renderRowContent={renderStudioRow}
    />
  );
}
