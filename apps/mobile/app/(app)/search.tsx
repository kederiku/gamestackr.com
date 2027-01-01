import { useDebounced } from "@gamestackr/api-client";
import { type Href, useRouter } from "expo-router";
import { Search, SearchX, ServerCrash, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { GlobalSearchEmptyState } from "@/components/search/GlobalSearchEmptyState";
import { GlobalSearchResults } from "@/components/search/GlobalSearchResults";
import {
  type SearchEntityKind,
  useGlobalSearchData,
} from "@/components/search/useGlobalSearchData";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { useColors } from "@/lib/useThemeSync";

/** Longueur minimale de query avant de lancer les fetches — parité web
 *  (`GlobalSearchPanel.MIN_QUERY_LENGTH`). */
const MIN_QUERY_LENGTH = 2;
/** Délai de debounce de la saisie — parité web (250ms). */
const SEARCH_DEBOUNCE_MS = 250;

/** Cibles de navigation par type d'entité — mêmes 4 routes que le web
 *  (`GlobalSearchPanel.navigateTo`). */
const ENTITY_PATHS: Record<SearchEntityKind, (slug: string) => Href> = {
  game: (slug) => `/(app)/games/${slug}`,
  company: (slug) => `/(app)/studios/${slug}`,
  creator: (slug) => `/(app)/creators/${slug}`,
  franchise: (slug) => `/(app)/franchises/${slug}`,
};

/**
 * Écran `/search` — recherche globale multi-entités plein écran (parité avec
 * le modal ⌘K web `GlobalSearch` / `GlobalSearchPanel`).
 *
 * STRUCTURE :
 *   - Header : back + champ de recherche autofocus (debounce 250ms)
 *   - Avant saisie : recherches récentes (re-pick / suppression unitaire) +
 *     « Vus récemment » (cf. `GlobalSearchEmptyState`)
 *   - Pendant : résultats groupés par entité (jeux / studios / créateurs /
 *     franchises) avec navigation au tap (cf. `GlobalSearchResults`)
 *   - Une recherche est mémorisée (`useRecentSearches.add`) au tap sur un
 *     résultat ou à la soumission clavier — même contrat que le web.
 * EDGE : erreur réseau sur les 4 endpoints → EmptyState explicite ; query
 *   sans aucun match → EmptyState « Aucun résultat ».
 */
export default function SearchScreen() {
  const router = useRouter();
  const colors = useColors();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const isSearching = debouncedQuery.trim().length >= MIN_QUERY_LENGTH;

  const { items: recentSearches, add: addRecent, remove: removeRecent } = useRecentSearches();
  const { items: recentlyViewed } = useRecentlyViewed();

  const { results, isFetching, isError, hasAnyResult, firstQueryHasData } = useGlobalSearchData(
    debouncedQuery,
    isSearching,
  );

  const navigateTo = useCallback(
    (kind: SearchEntityKind, slug: string) => {
      // Mémorise la recherche qui a mené au résultat (no-op si query vide —
      // cas du tap sur un jeu « Vus récemment »).
      const trimmed = debouncedQuery.trim();
      if (trimmed) addRecent(trimmed);
      router.push(ENTITY_PATHS[kind](slug));
    },
    [debouncedQuery, addRecent, router],
  );

  const handleSubmit = useCallback(() => {
    const trimmed = query.trim();
    if (trimmed) addRecent(trimmed);
  }, [query, addRecent]);

  const showEmptyState = !isSearching;
  // Erreur réseau / 5xx sur au moins un endpoint : affichée tant qu'aucun
  // résultat n'a pu être récupéré (sinon on laisse voir le partiel chargé).
  const showError = isSearching && !isFetching && isError && !hasAnyResult;
  const showNoResults = isSearching && !isFetching && !hasAnyResult && firstQueryHasData;
  const showLoading = isSearching && isFetching && !hasAnyResult;

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        showBack
        titleNode={
          <View className="flex-row items-center rounded-xl bg-bg-elevated px-3">
            <Search size={18} color={colors.textMuted} strokeWidth={2} />
            <TextInput
              testID="global-search-input"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={handleSubmit}
              placeholder="Jeux, studios, créateurs…"
              placeholderTextColor={colors.textDim}
              accessibilityLabel="Recherche globale"
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              // fontSize 16 explicite : sous 16px iOS zoom le viewport au
              // focus sur un TextInput (même garde que SearchBar).
              style={{ fontSize: 16 }}
              className="ml-2 h-11 flex-1 text-text"
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Effacer la recherche"
                hitSlop={8}
                onPress={() => setQuery("")}
                className="ml-2 p-1 active:opacity-60"
              >
                <X size={16} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
        }
      />

      {/* keyboardShouldPersistTaps : le premier tap sur un résultat doit
          naviguer directement, pas seulement fermer le clavier. */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {showEmptyState ? (
          <GlobalSearchEmptyState
            recentSearches={recentSearches}
            recentlyViewed={recentlyViewed}
            onPickQuery={setQuery}
            onRemoveRecent={removeRecent}
            onNavigateGame={(slug) => navigateTo("game", slug)}
          />
        ) : showLoading ? (
          <View className="py-12">
            <ActivityIndicator color={colors.accentTo} />
          </View>
        ) : showError ? (
          <EmptyState
            icon={ServerCrash}
            title="Erreur de chargement"
            description="La recherche est momentanément indisponible. Vérifie ta connexion et réessaie."
          />
        ) : showNoResults ? (
          <EmptyState
            icon={SearchX}
            title="Aucun résultat"
            description={`Pour « ${debouncedQuery.trim()} » — essaie avec d'autres mots-clés.`}
          />
        ) : (
          <GlobalSearchResults results={results} onNavigate={navigateTo} />
        )}
      </ScrollView>
    </View>
  );
}
