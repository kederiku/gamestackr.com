import type { components } from "@gamestackr/api-types";
import { Building2, PackageX } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { DirectoryIndex } from "@/components/taxonomy/DirectoryIndex";
import { HeroStat } from "@/components/taxonomy/HeroStat";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

type Company = components["schemas"]["Company"];

interface StudiosIndexPageProps {
  items: Company[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const TOP_COUNT = 12;
const matchStudio = (s: Company & { slug: string }, q: string): boolean =>
  s.name.toLowerCase().includes(q) || (s.country?.name?.toLowerCase().includes(q) ?? false);

export function StudiosIndexPage({ items, isLoading, isError }: StudiosIndexPageProps) {
  const index = useTaxonomyIndexFilter<Company>(items, TOP_COUNT, matchStudio);
  if (isLoading) return <LoadingSpinner size="lg" fullHeight />;
  if (isError)
    return (
      <EmptyState
        icon={PackageX}
        title="Erreur de chargement"
        description="Impossible de charger la liste des studios."
        fullHeight
      />
    );

  const { sorted } = index;
  const totalGames = sorted.reduce((a, s) => a + (s.games_count ?? 0), 0);
  const uniqueCountries = new Set(
    sorted.map((s) => s.country?.slug).filter((slug): slug is string => Boolean(slug)),
  ).size;

  return (
    <DirectoryIndex
      index={index}
      title="Studios & éditeurs"
      sectionTitle="Tous les studios"
      breadcrumb="Studios"
      singular="studio"
      searchLabel="Rechercher un studio"
      placeholder="Rechercher un studio, un pays…"
      empty={
        <EmptyState
          icon={Building2}
          title="Aucun studio"
          description="Pas encore de studio dans le catalogue."
        />
      }
      noResults="Aucun studio trouvé"
      stats={
        <>
          <HeroStat value={sorted.length} label="Studios" />
          {totalGames > 0 ? <HeroStat value={totalGames} label="Jeux référencés" /> : null}
          {uniqueCountries > 0 ? <HeroStat value={uniqueCountries} label="Pays" /> : null}
        </>
      }
      renderRanked={(studio) => <StudiosIndexTopCard key={studio.id} studio={studio} />}
      renderCard={(studio) => <StudiosIndexListCard studio={studio} />}
    />
  );
}
