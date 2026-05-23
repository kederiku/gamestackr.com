import { X } from "lucide-react-native";
import { memo, useCallback, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useCompanies, useFranchises, useGenres, usePlatforms, useTags } from "@/api/queries";
import type { RemovableKind, useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors } from "@/lib/useThemeSync";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface ActiveFiltersBarProps {
  filters: FiltersHook;
}

interface ActivePill {
  key: string;
  category: string;
  label: string;
  kind: RemovableKind;
  id?: number;
}

/** Pill extrait + memoized : sans ça, chaque toggle dans Browse re-créait
 *  une closure onRemove pour chacune des N pills (visible avec 8+ filtres).
 *  `onRemove` est stable (useCallback dans useBrowseFilters), `kind`/`id`
 *  sont primitives → memo skip le re-render des pills inchangées. */
const FilterPill = memo(function FilterPill({
  category,
  label,
  kind,
  id,
  onRemove,
  bgColor,
  iconColor,
}: {
  category: string;
  label: string;
  kind: RemovableKind;
  id?: number;
  onRemove: (kind: RemovableKind, id?: number) => void;
  bgColor: string;
  iconColor: string;
}) {
  const handlePress = useCallback(() => {
    onRemove(kind, id);
  }, [onRemove, kind, id]);
  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Retirer le filtre ${category} ${label}`}
      className="flex-row items-center gap-2 rounded-full px-3 py-1.5"
      style={{ backgroundColor: bgColor }}
    >
      <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
        {category}
      </Text>
      <Text className="font-medium text-sm text-text">{label}</Text>
      <X size={14} color={iconColor} strokeWidth={2.5} />
    </Pressable>
  );
});

/** Affiche les filtres appliqués sous forme de pills tappables. Click pill →
 *  retrait LIVE de l'item correspondant via removeOne. Bouton "Tout effacer"
 *  → clearAll. */
export function ActiveFiltersBar({ filters }: ActiveFiltersBarProps) {
  const { applied, removeOne, clearAll } = filters;
  const colors = useColors();

  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: platforms } = usePlatforms();
  const { data: franchises } = useFranchises();
  const { data: studios } = useCompanies();

  const pills = useMemo<ActivePill[]>(() => {
    const out: ActivePill[] = [];
    const lookup = <T extends { id: number; name: string }>(items: T[] | undefined, id: number) =>
      items?.find((x) => x.id === id)?.name ?? `#${id}`;

    for (const id of applied.genreIds) {
      out.push({
        key: `genre-${id}`,
        category: "Genre",
        label: lookup(genres, id),
        kind: "genre",
        id,
      });
    }
    for (const id of applied.platformIds) {
      out.push({
        key: `platform-${id}`,
        category: "Plateforme",
        label: lookup(platforms, id),
        kind: "platform",
        id,
      });
    }
    for (const id of applied.tagIds) {
      out.push({
        key: `tag-${id}`,
        category: "Tag",
        label: lookup(tags, id),
        kind: "tag",
        id,
      });
    }
    for (const id of applied.studioIds) {
      out.push({
        key: `studio-${id}`,
        category: "Studio",
        label: lookup(studios, id),
        kind: "studio",
        id,
      });
    }
    if (applied.franchiseId !== undefined) {
      out.push({
        key: `franchise-${applied.franchiseId}`,
        category: "Franchise",
        label: lookup(franchises, applied.franchiseId),
        kind: "franchise",
        id: applied.franchiseId,
      });
    }
    if (applied.yearMin !== undefined || applied.yearMax !== undefined) {
      out.push({
        key: "year-range",
        category: "Année",
        label: `${applied.yearMin ?? "…"} — ${applied.yearMax ?? "…"}`,
        kind: "year",
      });
    }
    return out;
  }, [applied, genres, platforms, tags, studios, franchises]);

  if (pills.length === 0) return null;

  const pillBgColor = `${colors.accentMuted}4D`;

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {pills.map((p) => (
        <FilterPill
          key={p.key}
          category={p.category}
          label={p.label}
          kind={p.kind}
          id={p.id}
          onRemove={removeOne}
          bgColor={pillBgColor}
          iconColor={colors.text}
        />
      ))}
      <Pressable
        onPress={clearAll}
        accessibilityRole="button"
        accessibilityLabel="Effacer tous les filtres"
        hitSlop={8}
        // Feedback tactile : sans style/ripple, le tap passait inaperçu (pas
        // de différence visuelle entre clic et idle).
        android_ripple={{ color: colors.bgChip, borderless: true }}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingHorizontal: 4 })}
      >
        <Text className="font-medium text-sm text-text-muted underline">Tout effacer</Text>
      </Pressable>
    </View>
  );
}
