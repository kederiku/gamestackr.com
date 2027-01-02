import type { Platform } from "@gamestackr/api-client";
import { memo, useMemo } from "react";
import { FilterableIndex, type IndexPageProps } from "@/components/taxonomy/FilterableIndex";
import { GroupedIndexSection } from "@/components/taxonomy/GroupedIndexSection";
import { IndexLinkCard } from "@/components/taxonomy/IndexLinkCard";
import { ICON_SIZE } from "@/lib/icons";
import { platformIcon } from "@/lib/platformIcon";
import { useIndexSearch } from "@/lib/useIndexSearch";

interface ManufacturerGroup {
  /** Pseudo-id : pk Company quand connu, sentinel `0` pour les "sans constructeur" (ex: PC). */
  id: number;
  name: string;
  /** Slug de la Company → linke vers `/studios/<slug>`. Vide si bucket "sans constructeur". */
  slug: string | null;
  platforms: Platform[];
}

function groupByManufacturer(items: Platform[]) {
  const buckets = new Map<number, ManufacturerGroup>();
  for (const p of items) {
    const key = p.manufacturer?.id ?? 0;
    if (!buckets.has(key)) {
      buckets.set(key, {
        id: key,
        name: p.manufacturer?.name ?? "Autres",
        slug: p.manufacturer?.slug ?? null,
        platforms: [],
      });
    }
    buckets.get(key)?.platforms.push(p);
  }

  // Tri à 2 niveaux :
  // 1. Plateformes dans chaque groupe : release_year DESC (plus récent en haut)
  //    avec fallback sur le name pour les plateformes sans année connue.
  // 2. Groupes : par nom alpha, MAIS le bucket "Autres" (plateformes
  //    sans manufacturer connu, ex: PC) rejeté en fin de liste.
  for (const g of buckets.values()) {
    g.platforms.sort((a, b) => {
      const yearDiff = (b.release_year ?? 0) - (a.release_year ?? 0);
      if (yearDiff !== 0) return yearDiff;
      return a.name.localeCompare(b.name, "fr");
    });
  }

  return [...buckets.values()].sort((a, b) => {
    if (a.id === 0) return 1;
    if (b.id === 0) return -1;
    return a.name.localeCompare(b.name, "fr");
  });
}

const platformText = (platform: Platform) =>
  [platform.name, platform.abbreviation, platform.manufacturer?.name, platform.release_year].join(
    " ",
  );

export function PlatformsIndexPage({ items, ...state }: IndexPageProps<Platform>) {
  const search = useIndexSearch(items, platformText);
  const groups = useMemo(() => groupByManufacturer(search.results), [search.results]);

  return (
    <FilterableIndex
      kind="platforms"
      search={search}
      group={{ count: groups.filter((group) => group.id !== 0).length, singular: "constructeur" }}
      {...state}
    >
      <PlatformGroups groups={groups} />
    </FilterableIndex>
  );
}

const PlatformGroups = memo(function PlatformGroups({ groups }: { groups: ManufacturerGroup[] }) {
  return (
    <div className="space-y-7 sm:space-y-9">
      {groups.map((group) => (
        <GroupedIndexSection
          key={group.id}
          headingId={`manufacturer-${group.id}`}
          title={group.name}
          // Si la Company est référencée côté studios, le titre devient
          // un lien vers `/studios/<slug>` — cross-link entre la fiche
          // constructeur et la liste de ses consoles (maillage SEO).
          titleHref={group.slug ? `/studios/${group.slug}` : null}
          count={group.platforms.length}
          countLabel="plateforme"
        >
          {group.platforms.map((p) => (
            <li key={p.id}>
              <PlatformCard platform={p} />
            </li>
          ))}
        </GroupedIndexSection>
      ))}
    </div>
  );
});

function PlatformCard({ platform }: { platform: Platform }) {
  const Icon = platformIcon(platform.slug ?? "");
  return (
    <IndexLinkCard
      to={`/platforms/${platform.slug}`}
      icon={<Icon aria-hidden="true" size={ICON_SIZE["2xl"]} />}
      title={platform.name}
      subtitle={
        platform.abbreviation && platform.abbreviation !== platform.name
          ? `${platform.abbreviation}${platform.release_year ? ` · ${platform.release_year}` : ""}`
          : platform.release_year
            ? `Sortie ${platform.release_year}`
            : "Plateforme"
      }
    />
  );
}
