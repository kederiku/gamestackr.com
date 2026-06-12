/**
 * Empty state de la recherche globale — affiché quand pas de query (< 2 chars).
 *
 * WHY : miroir mobile de `apps/web/src/components/search/GlobalSearchEmptyState.tsx`.
 *   Transformer l'instant "écran ouvert, rien à chercher encore" en un moment
 *   utile. Au lieu d'un écran vide, on propose des raccourcis :
 *   - Recherches récentes (AsyncStorage) — reprend une session précédente
 *   - Vus récemment (AsyncStorage) — accès rapide aux jeux explorés
 *   Si rien à afficher (utilisateur neuf), hint encourageant "Que cherches-tu ?".
 * STRUCTURE :
 *   - Si pas de recents ni viewed : hint centré
 *   - Sinon : section "Recherches récentes" + section "Vus récemment"
 *   - Recent : tap pick (re-remplit l'input) + bouton remove (X) unitaire
 *   - Viewed : tap → navigation vers la fiche jeu (max 5 affichés)
 * DEPS :
 *   - Props : `recentSearches` / `recentlyViewed` (shapes des hooks lib/),
 *     callbacks `onPickQuery` / `onRemoveRecent` / `onNavigateGame`
 *   - `SearchSection` (internals), `GameImage`, icônes lucide
 */

import { ChevronRight, Clock, Eye, Search, X } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { GameImage } from "@/components/GameImage";
import { tapLight } from "@/lib/haptics";
import type { RecentlyViewedGame } from "@/lib/useRecentlyViewed";
import type { RecentSearch } from "@/lib/useRecentSearches";
import { useColors } from "@/lib/useThemeSync";
import { SearchSection } from "./internals";

/** Cap d'affichage de la section « Vus récemment » — parité web (le store en
 *  garde 10, on n'en montre que 5 pour laisser la place aux recherches). */
const MAX_VIEWED_SHOWN = 5;

interface GlobalSearchEmptyStateProps {
  recentSearches: RecentSearch[];
  recentlyViewed: RecentlyViewedGame[];
  onPickQuery: (query: string) => void;
  onRemoveRecent: (query: string) => void;
  onNavigateGame: (slug: string) => void;
}

export function GlobalSearchEmptyState({
  recentSearches,
  recentlyViewed,
  onPickQuery,
  onRemoveRecent,
  onNavigateGame,
}: GlobalSearchEmptyStateProps) {
  const colors = useColors();
  const hasContent = recentSearches.length > 0 || recentlyViewed.length > 0;

  if (!hasContent) {
    return (
      <View className="items-center gap-3 px-6 py-12">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-bg-elevated">
          <Search size={20} color={colors.accentTo} strokeWidth={2} />
        </View>
        <View className="items-center gap-1">
          <Text className="font-medium text-sm text-text">Que cherches-tu ?</Text>
          <Text className="text-center text-text-muted text-xs">
            Jeux, studios, créateurs ou franchises — tape au moins 2 caractères.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View>
      {recentSearches.length > 0 ? (
        <SearchSection title="Recherches récentes" icon={Clock}>
          {recentSearches.map((s) => (
            <View key={s.query} className="flex-row items-center gap-3 px-4 py-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Relancer la recherche ${s.query}`}
                onPress={() => {
                  tapLight();
                  onPickQuery(s.query);
                }}
                className="flex-1 flex-row items-center gap-3 active:opacity-70"
              >
                <View className="h-9 w-9 items-center justify-center rounded-md bg-bg-chip">
                  <Clock size={14} color={colors.textDim} strokeWidth={2} />
                </View>
                <Text numberOfLines={1} className="flex-1 text-sm text-text">
                  {s.query}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Supprimer la recherche ${s.query}`}
                hitSlop={8}
                onPress={() => onRemoveRecent(s.query)}
                className="rounded-md p-1 active:opacity-60"
              >
                <X size={14} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>
          ))}
        </SearchSection>
      ) : null}

      {recentlyViewed.length > 0 ? (
        <SearchSection title="Vus récemment" icon={Eye}>
          {recentlyViewed.slice(0, MAX_VIEWED_SHOWN).map((g) => (
            <Pressable
              key={g.slug}
              accessibilityRole="button"
              accessibilityLabel={`Ouvrir ${g.name}`}
              onPress={() => {
                tapLight();
                onNavigateGame(g.slug);
              }}
              className="flex-row items-center gap-3 px-4 py-2 active:bg-bg-chip/80"
            >
              <View style={{ width: 32 }}>
                <GameImage
                  slug={g.slug}
                  name={g.name}
                  assets={g.assets}
                  preferredType="LIBRARY"
                  aspectRatio="portrait"
                  targetWidth={32}
                />
              </View>
              <Text numberOfLines={1} className="flex-1 font-medium text-sm text-text">
                {g.name}
              </Text>
              <ChevronRight size={14} color={colors.textDim} strokeWidth={2} />
            </Pressable>
          ))}
        </SearchSection>
      ) : null}
    </View>
  );
}
