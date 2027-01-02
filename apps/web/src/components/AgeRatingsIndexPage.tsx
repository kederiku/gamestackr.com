import type { AgeRating } from "@gamestackr/api-client";
import { memo, useMemo, useState } from "react";
import { FilterableIndex, type IndexPageProps } from "@/components/taxonomy/FilterableIndex";
import { GroupedIndexSection } from "@/components/taxonomy/GroupedIndexSection";
import { IndexLinkCard } from "@/components/taxonomy/IndexLinkCard";
import { cn } from "@/lib/cn";
import { useIndexSearch } from "@/lib/useIndexSearch";

function groupByOrganization(items: AgeRating[]) {
  const buckets = new Map<string, AgeRating[]>();
  for (const r of items) {
    const orgCode = r.organization.code;
    if (!buckets.has(orgCode)) buckets.set(orgCode, []);
    buckets.get(orgCode)?.push(r);
  }

  // Les codes numériques précèdent les lettres, dans l’ordre des âges.
  for (const list of buckets.values()) {
    list.sort((a, b) => {
      const na = Number.parseInt(a.code, 10);
      const nb = Number.parseInt(b.code, 10);
      const aIsNum = Number.isFinite(na);
      const bIsNum = Number.isFinite(nb);
      if (aIsNum && bIsNum) return na - nb;
      if (aIsNum) return -1;
      if (bIsNum) return 1;
      return a.code.localeCompare(b.code, "fr");
    });
  }

  return [...buckets.entries()]
    .map(([organization, list]) => ({ organization, ratings: list }))
    .sort((a, b) => a.organization.localeCompare(b.organization, "fr"));
}

const ratingText = (rating: AgeRating) =>
  `${rating.organization.code} ${rating.code} ${rating.label} ${rating.organization.name}`;

export function AgeRatingsIndexPage({ items, ...state }: IndexPageProps<AgeRating>) {
  const search = useIndexSearch(items, ratingText);
  const groups = useMemo(() => groupByOrganization(search.results), [search.results]);
  return (
    <FilterableIndex
      kind="age-ratings"
      search={search}
      group={{ count: groups.length, singular: "organisme" }}
      {...state}
    >
      <RatingGroups groups={groups} />
    </FilterableIndex>
  );
}

const RatingGroups = memo(function RatingGroups({
  groups,
}: {
  groups: ReturnType<typeof groupByOrganization>;
}) {
  return (
    <div className="space-y-7 sm:space-y-9">
      {groups.map((group) => (
        <GroupedIndexSection
          key={group.organization}
          headingId={`organization-${group.organization}`}
          title={group.organization}
          count={group.ratings.length}
          countLabel="niveau"
          countPlural="niveaux"
          compact
        >
          {group.ratings.map((r) => (
            <li key={r.id}>
              <RatingCard rating={r} />
            </li>
          ))}
        </GroupedIndexSection>
      ))}
    </div>
  );
});

function RatingCard({ rating }: { rating: AgeRating }) {
  const [failed, setFailed] = useState<string>();
  const codeInLabel = rating.label.split(/\s+/).includes(rating.code);
  const image = rating.image;
  return (
    <IndexLinkCard
      to={`/age-ratings/${rating.slug}`}
      icon={
        image && image !== failed ? (
          <img
            src={image}
            alt={codeInLabel ? "" : rating.code}
            className="size-8 rounded-sm object-contain"
            onError={() => setFailed(image)}
          />
        ) : (
          <span
            aria-hidden={codeInLabel}
            className={cn(
              "max-w-full wrap-anywhere text-center font-display font-bold text-accent leading-none",
              rating.code.length > 4 ? "text-sm" : rating.code.length > 2 ? "text-lg" : "text-2xl",
            )}
          >
            {rating.code}
          </span>
        )
      }
      title={rating.label}
    />
  );
}
