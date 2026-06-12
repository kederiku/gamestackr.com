import { useRouter } from "expo-router";
import { PackageX, SearchX } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SearchBar } from "@/components/SearchBar";
import { IndexTopSection } from "@/components/taxonomy/IndexTopSection";
import {
  type TaxonomyIndexItem,
  useTaxonomyIndexFilter,
} from "@/components/taxonomy/useTaxonomyIndexFilter";
import { tapLight } from "@/lib/haptics";

interface TaxonomyIndexSearchConfig<T extends TaxonomyIndexItem> {
  placeholder: string;
  /** Prédicat de recherche, appelé seulement quand une recherche est active.
   *  À définir au niveau module côté route (référence stable — cf.
   *  useTaxonomyIndexFilter). */
  matcher: (item: T & { slug: string }, deferredSearch: string) => boolean;
}

interface TaxonomyIndexScreenProps<T extends TaxonomyIndexItem> {
  taxonomyKind: "genres" | "franchises" | "tags" | "studios";
  items: T[] | undefined;
  isLoading: boolean;
  isError: boolean;
  /** Recherche client-side — activée par config sur studios + franchises ;
   *  genres/tags restent sans recherche (parité web exacte). */
  search?: TaxonomyIndexSearchConfig<T>;
  /** Titre de la section « Top » horizontale (ex: "Top studios"). Masquée si
   *  recherche active ou liste courte (seuil web : > TOP_COUNT×1.5 entrées). */
  topTitle?: string;
  /** Stats hero (remplacent le compteur d'entrées). Calculées côté route
   *  (mirror des HeroStat web) ; `undefined` → compteur simple. */
  heroStats?: ReadonlyArray<{ value: number; label: string }>;
  /** Contenu custom des rows (logo + meta-line). Default : nom seul. */
  renderRowContent?: (item: T & { slug: string }) => ReactNode;
}

const KIND_PLURAL_LABELS: Record<TaxonomyIndexScreenProps<never>["taxonomyKind"], string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
};

const KIND_DESCRIPTIONS: Record<TaxonomyIndexScreenProps<never>["taxonomyKind"], string> = {
  genres: "Tous les genres de jeux disponibles.",
  franchises: "Toutes les franchises référencées.",
  tags: "Tous les tags utilisés pour classer les jeux.",
  studios: "Tous les studios et éditeurs ayant au moins un jeu.",
};

/** Offset (px) auquel le sticky header révèle le titre. Calé sur la fin du
 *  hero (paddingTop ~80 + H1 + description + count ≈ 160-180px). */
const HERO_REVEAL_AT = 140;

/** Taille de la section « Top » — même valeur que le web (TOP_COUNT des
 *  Studios/FranchisesIndexPage). Pilote aussi le seuil showTopSection. */
const TOP_COUNT = 12;

/** Matcher par défaut (nom seul) — niveau module pour une référence stable
 *  (le hook memoïse dessus). Utilisé quand `search` n'est pas configurée :
 *  deferredSearch reste vide, donc il n'est jamais réellement appelé. */
const defaultMatcher = (item: TaxonomyIndexItem & { slug: string }, q: string): boolean =>
  item.name.toLowerCase().includes(q);

/**
 * Mirror RN de la `<TaxonomyIndexPage>` web. Liste alphabétiquement toutes
 * les entrées d'une taxonomy, chaque entrée navigue vers son hub
 * `/genres/<slug>` etc.
 *
 * Header parallax : H1 dans la zone hero (scrolle avec le contenu), nom
 * compact dans le sticky header en haut (révélé au scroll).
 *
 * Mode « riche » (studios / franchises) : recherche client-side différée,
 * stats hero, section Top horizontale et rows à métadonnées — tous opt-in
 * via props pour que genres/tags gardent le rendu simple (parité web).
 *
 * Divergences assumées vs web (scope pragmatique RN) :
 * - pas de nav alphabétique sticky (le rail A-Z web demanderait des mesures
 *   de sections + scrollToIndex fragiles sur FlatList — non porté) ;
 * - la recherche vit dans le hero (pas de sticky bar) et retire vraiment
 *   les rows non matchées (pas d'enjeu SEO en natif).
 */
export function TaxonomyIndexScreen<T extends TaxonomyIndexItem>({
  taxonomyKind,
  items,
  isLoading,
  isError,
  search,
  topTitle,
  heroStats,
  renderRowContent,
}: TaxonomyIndexScreenProps<T>) {
  const router = useRouter();
  const pluralLabel = KIND_PLURAL_LABELS[taxonomyKind];
  const description = KIND_DESCRIPTIONS[taxonomyKind];

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  // Hook appelé inconditionnellement (avant les early returns loading/error)
  // pour respecter les règles des hooks. Tri alpha FR (accents) + filtre des
  // entrées sans slug + recherche différée + top par games_count.
  const { sorted, filtered, top, showTopSection, searchInput, setSearchInput, deferredSearch } =
    useTaxonomyIndexFilter<T>(items, TOP_COUNT, search?.matcher ?? defaultMatcher);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 bg-bg">
        <ScreenHeader showBack title={pluralLabel} />
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Erreur de chargement"
            description={`Impossible de charger la liste des ${pluralLabel.toLowerCase()}.`}
          />
        </View>
      </View>
    );
  }

  const openHub = (item: T & { slug: string }) => {
    tapLight();
    router.push(`/${taxonomyKind}/${item.slug}`);
  };

  const Hero = (
    <View>
      <View className="px-4 pt-20 pb-4">
        <Text className="font-bold text-3xl text-text">{pluralLabel}</Text>
        <Text className="mt-2 text-sm text-text-muted">{description}</Text>
        {heroStats && heroStats.length > 0 && sorted.length > 0 ? (
          // Stats row façon HeroStat web (studios/jeux/pays, franchises/jeux/années).
          <View className="mt-3 flex-row flex-wrap gap-x-8 gap-y-2">
            {heroStats.map((stat) => (
              <View key={stat.label}>
                <Text className="font-bold text-text text-xl">{stat.value}</Text>
                <Text className="mt-0.5 text-[10px] text-text-dim uppercase tracking-wider">
                  {stat.label}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="mt-1 text-text-dim text-xs">
            {sorted.length} entrée{sorted.length > 1 ? "s" : ""}
          </Text>
        )}
        {search && sorted.length > 0 ? (
          <View className="mt-4">
            <SearchBar
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder={search.placeholder}
            />
            {deferredSearch ? (
              <Text className="mt-2 text-text-dim text-xs">
                {filtered.length} résultat{filtered.length > 1 ? "s" : ""}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {topTitle && showTopSection && !deferredSearch ? (
        <IndexTopSection title={topTitle} items={top} onPressItem={openHub} />
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        transparent
        showBack
        title={pluralLabel}
        scrollY={scrollY}
        revealAt={HERO_REVEAL_AT}
      />
      <Animated.FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={Hero}
        // Permet de taper une row pendant que le clavier de recherche est
        // ouvert ; le scroll le referme (pattern natif standard).
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }: { item: T & { slug: string } }) => (
          <Pressable
            onPress={() => openHub(item)}
            className="flex-row items-center justify-between gap-3 border-bg-divider/40 border-b px-4 py-3 active:bg-bg-elevated/40"
          >
            {renderRowContent ? (
              <View className="flex-1">{renderRowContent(item)}</View>
            ) : (
              <Text className="font-medium text-base text-text">{item.name}</Text>
            )}
            <Text className="text-text-dim text-xs">›</Text>
          </Pressable>
        )}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        ListEmptyComponent={
          <View className="items-center px-6 pt-16">
            {deferredSearch ? (
              <EmptyState
                icon={SearchX}
                title="Aucun résultat"
                description={`Pas de match pour « ${searchInput.trim()} ».`}
              />
            ) : (
              <EmptyState
                icon={PackageX}
                title="Aucune entrée"
                description={`Pas encore de ${pluralLabel.toLowerCase()} référencé.`}
              />
            )}
          </View>
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </View>
  );
}
