import { type Game, requireSlug } from "@gamestackr/api-client";
import { PackageX } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { ScreenHeader } from "@/components/ScreenHeader";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";

export type TaxonomyKind =
  | "genres"
  | "franchises"
  | "tags"
  | "studios"
  | "platforms"
  | "age-ratings";

interface TaxonomyHubScreenProps {
  taxonomyKind: TaxonomyKind;
  /** Le nom à afficher en H1 / titre. */
  name: string | undefined;
  /** Description optionnelle (du modèle ou copy custom). */
  description?: string | null;
  /** Compteur affiché sous le titre. */
  gamesCount?: number;
  /** Subtitle alternatif (override le compteur — ex: "Sony · 2020 · 152 jeux"). */
  subtitle?: string;
  games: Game[];
  isLoading: boolean;
  isError: boolean;
  /** Slot pour un bloc custom (ex: avatar, logo). */
  headerExtra?: ReactNode;
}

const KIND_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genre",
  franchises: "Franchise",
  tags: "Tag",
  studios: "Studio",
  platforms: "Plateforme",
  "age-ratings": "Classification",
};

/**
 * Mirror RN du composant web `<TaxonomyHubPage>`. Affiche la fiche d'une
 * taxonomy avec son nom (h1), description, compteur de jeux et la grille
 * des jeux rattachés. Header avec bouton retour natif (pas de breadcrumb
 * visible — convention mobile).
 */
export function TaxonomyHubScreen({
  taxonomyKind,
  name,
  description,
  gamesCount,
  subtitle,
  games,
  isLoading,
  isError,
  headerExtra,
}: TaxonomyHubScreenProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const kindLabel = KIND_LABELS[taxonomyKind];

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  if (isError || !name) {
    return (
      <View className="flex-1 bg-bg">
        <ScreenHeader showBack />
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Page introuvable"
            description="Cette page n'existe pas ou a été retirée."
          />
        </View>
      </View>
    );
  }

  // Description SEO-equivalent côté UX : fallback générique si la description
  // métier est vide. Identique au web pour cohérence.
  const headerSubtitle =
    subtitle ??
    (gamesCount !== undefined ? `${gamesCount} jeu${gamesCount > 1 ? "x" : ""}` : undefined);

  const ListHeader = (
    <View>
      <ScreenHeader showBack />
      <View className="px-4 pt-2 pb-5">
        {headerExtra ? <View className="mb-3">{headerExtra}</View> : null}
        <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
          {kindLabel}
        </Text>
        <Text className="mt-1 font-bold text-3xl text-text">{name}</Text>
        {headerSubtitle ? (
          <Text className="mt-1.5 text-sm text-text-muted">{headerSubtitle}</Text>
        ) : null}
        {description && description.trim().length > 0 ? (
          <Text className="mt-3 text-sm text-text-muted leading-5">{description}</Text>
        ) : null}
      </View>
    </View>
  );

  if (games.length === 0) {
    return (
      <View className="flex-1 bg-bg">
        {ListHeader}
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Aucun jeu pour le moment"
            description={`Pas encore de jeu rattaché à ce ${kindLabel.toLowerCase()}.`}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-bg">
      <FlatList
        data={games}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        renderItem={({ item }) => (
          <GameCardGrid
            slug={requireSlug(item)}
            name={item.name}
            assets={item.assets}
            width={cardWidth}
          />
        )}
        ListHeaderComponent={ListHeader}
        columnWrapperStyle={{
          gap: GRID_GAP,
          justifyContent: "flex-start",
          paddingHorizontal: GRID_PADDING,
        }}
        contentContainerStyle={{ gap: 16, paddingBottom: 32 }}
        windowSize={5}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        removeClippedSubviews
      />
    </View>
  );
}
