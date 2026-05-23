import { useRouter } from "expo-router";
import { PackageX } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { tapLight } from "@/lib/haptics";

interface TaxonomyEntry {
  id: number;
  name: string;
  slug?: string;
}

interface TaxonomyIndexScreenProps {
  taxonomyKind: "genres" | "franchises" | "tags" | "studios";
  items: TaxonomyEntry[] | undefined;
  isLoading: boolean;
  isError: boolean;
}

const KIND_PLURAL_LABELS: Record<TaxonomyIndexScreenProps["taxonomyKind"], string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
};

const KIND_DESCRIPTIONS: Record<TaxonomyIndexScreenProps["taxonomyKind"], string> = {
  genres: "Tous les genres de jeux disponibles.",
  franchises: "Toutes les franchises référencées.",
  tags: "Tous les tags utilisés pour classer les jeux.",
  studios: "Tous les studios et éditeurs ayant au moins un jeu.",
};

/** Offset (px) auquel le sticky header révèle le titre. Calé sur la fin du
 *  hero (paddingTop ~80 + H1 + description + count ≈ 160-180px). */
const HERO_REVEAL_AT = 140;

/**
 * Mirror RN de la `<TaxonomyIndexPage>` web. Liste alphabétiquement toutes
 * les entrées d'une taxonomy, chaque entrée navigue vers son hub
 * `/genres/<slug>` etc.
 *
 * Header parallax : H1 dans la zone hero (scrolle avec le contenu), nom
 * compact dans le sticky header en haut (révélé au scroll).
 */
export function TaxonomyIndexScreen({
  taxonomyKind,
  items,
  isLoading,
  isError,
}: TaxonomyIndexScreenProps) {
  const router = useRouter();
  const pluralLabel = KIND_PLURAL_LABELS[taxonomyKind];
  const description = KIND_DESCRIPTIONS[taxonomyKind];

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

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

  // Tri alpha avec localeCompare("fr") pour gérer les accents (Émission /
  // Edition par exemple). On filtre les entrées sans slug (sécurité).
  const sorted = (items ?? [])
    .filter((it): it is TaxonomyEntry & { slug: string } => Boolean(it.slug))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  const Hero = (
    <View className="px-4 pt-20 pb-4">
      <Text className="font-bold text-3xl text-text">{pluralLabel}</Text>
      <Text className="mt-2 text-sm text-text-muted">{description}</Text>
      <Text className="mt-1 text-text-dim text-xs">
        {sorted.length} entrée{sorted.length > 1 ? "s" : ""}
      </Text>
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
        data={sorted}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={Hero}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              tapLight();
              router.push(`/${taxonomyKind}/${item.slug}`);
            }}
            className="flex-row items-center justify-between border-bg-divider/40 border-b px-4 py-3 active:bg-bg-elevated/40"
          >
            <Text className="font-medium text-base text-text">{item.name}</Text>
            <Text className="text-text-dim text-xs">›</Text>
          </Pressable>
        )}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        ListEmptyComponent={
          <View className="items-center px-6 pt-16">
            <EmptyState
              icon={PackageX}
              title="Aucune entrée"
              description={`Pas encore de ${pluralLabel.toLowerCase()} référencé.`}
            />
          </View>
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </View>
  );
}
