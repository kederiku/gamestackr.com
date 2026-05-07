import { X } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useCompanies, useFranchises, useGenres, usePlatforms, useTags } from "@/api/queries";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors } from "@/lib/useThemeSync";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface ActiveFiltersBarProps {
  filters: FiltersHook;
}

interface ActivePill {
  key: string;
  category: string;
  label: string;
  onRemove: () => void;
}

/** Affiche les filtres appliqués sous forme de pills tappables. Click pill →
 *  retrait LIVE de l'item correspondant via removeOne. Bouton "Tout effacer"
 *  → clearAll. */
export function ActiveFiltersBar({ filters }: ActiveFiltersBarProps) {
  const { applied } = filters;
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
        onRemove: () => filters.removeOne("genre", id),
      });
    }
    for (const id of applied.platformIds) {
      out.push({
        key: `platform-${id}`,
        category: "Plateforme",
        label: lookup(platforms, id),
        onRemove: () => filters.removeOne("platform", id),
      });
    }
    for (const id of applied.tagIds) {
      out.push({
        key: `tag-${id}`,
        category: "Tag",
        label: lookup(tags, id),
        onRemove: () => filters.removeOne("tag", id),
      });
    }
    for (const id of applied.studioIds) {
      out.push({
        key: `studio-${id}`,
        category: "Studio",
        label: lookup(studios, id),
        onRemove: () => filters.removeOne("studio", id),
      });
    }
    if (applied.franchiseId !== undefined) {
      out.push({
        key: `franchise-${applied.franchiseId}`,
        category: "Franchise",
        label: lookup(franchises, applied.franchiseId),
        onRemove: () => filters.removeOne("franchise"),
      });
    }
    if (applied.yearMin !== undefined || applied.yearMax !== undefined) {
      out.push({
        key: "year-range",
        category: "Année",
        label: `${applied.yearMin ?? "…"} — ${applied.yearMax ?? "…"}`,
        onRemove: () => filters.removeOne("year"),
      });
    }
    return out;
  }, [applied, genres, platforms, tags, studios, franchises, filters]);

  if (pills.length === 0) return null;

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {pills.map((p) => (
        <Pressable
          key={p.key}
          onPress={p.onRemove}
          accessibilityLabel={`Retirer le filtre ${p.category} ${p.label}`}
          className="flex-row items-center gap-2 rounded-full px-3 py-1.5"
          style={{ backgroundColor: `${colors.accentMuted}4D` }}
        >
          <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
            {p.category}
          </Text>
          <Text className="font-medium text-sm text-text">{p.label}</Text>
          <X size={14} color={colors.text} strokeWidth={2.5} />
        </Pressable>
      ))}
      <Pressable
        onPress={filters.clearAll}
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
