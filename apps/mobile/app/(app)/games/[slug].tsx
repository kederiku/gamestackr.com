import { requireSlug } from "@gamestackr/api-client";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Button } from "@/components/Button";
import { Carousel } from "@/components/Carousel";
import { Chip } from "@/components/Chip";
import { GameImage } from "@/components/GameImage";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { formatRelative } from "@/lib/dates";
import { useColors } from "@/lib/useThemeSync";

export default function GameDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const colors = useColors();
  const { data: game, isLoading, isError, refetch, isRefetching } = useGame(slug);

  // Franchise principale (s'il y en a) pour le carrousel "Plus de cette franchise"
  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.slug);

  if (isLoading) {
    return (
      <View className="flex-1 bg-bg">
        <Skeleton className="aspect-video rounded-none" />
        <View className="px-4 pt-5">
          <Skeleton style={{ height: 28, width: "70%", borderRadius: 6 }} />
          <Skeleton style={{ marginTop: 16, height: 14, borderRadius: 4 }} />
          <Skeleton style={{ marginTop: 8, height: 14, borderRadius: 4 }} />
          <Skeleton style={{ marginTop: 8, height: 14, width: "85%", borderRadius: 4 }} />
        </View>
      </View>
    );
  }

  if (isError || !game) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-bg px-8">
        <Text className="text-center font-semibold text-lg text-text">Jeu introuvable</Text>
        <Text className="mt-2 text-center text-sm text-text-muted">
          Le contenu n'a pas pu être chargé.
        </Text>
        <View className="mt-6 w-full max-w-xs gap-3">
          <Button label="Réessayer" onPress={() => refetch()} />
          <Button label="Retour à l'accueil" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const otherFranchiseGames = (franchiseGames?.results ?? []).filter((g) => g.id !== game.id);

  return (
    <View className="flex-1 bg-bg">
      <StatusBar style="light" translucent />
      <ScreenHeader transparent showBack />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.accentTo}
            colors={[colors.accentTo]}
          />
        }
      >
        {/* Hero */}
        <View className="relative">
          <GameImage
            slug={requireSlug(game)}
            name={game.name}
            assets={game.assets}
            preferredType="HERO"
            aspectRatio="landscape"
            className="rounded-none"
          />
          {/* Vignette gradient vertical en bas du hero pour la lisibilité du titre. */}
          <LinearGradient
            colors={["transparent", "rgba(10,10,10,0.7)", "#0a0a0a"]}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "60%" }}
          />
        </View>

        <View className="px-4 pt-5">
          <Text className="font-bold text-3xl text-text">{game.name}</Text>

          {game.description ? (
            <Text className="mt-3 text-base text-text-muted leading-6">{game.description}</Text>
          ) : null}
        </View>

        {/* Walkthroughs (juste après la description, plein-largeur) */}
        <PlaylistsSection gameId={game.id} />

        <View className="px-4">
          {/* Genres */}
          {game.genres && game.genres.length > 0 ? (
            <View className="mt-6">
              <Text className="mb-2 text-sm text-text-muted">Genres</Text>
              <View className="flex-row flex-wrap gap-2">
                {game.genres.map((g) => (
                  <Chip
                    key={g.id}
                    label={g.name}
                    onPress={() => router.push({ pathname: "/browse", params: { genre: g.slug } })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Franchises */}
          {game.franchises && game.franchises.length > 0 ? (
            <View className="mt-5">
              <Text className="mb-2 text-sm text-text-muted">Franchise</Text>
              <View className="flex-row flex-wrap gap-2">
                {game.franchises.map((f) => (
                  <Chip
                    key={f.id}
                    label={f.name}
                    onPress={() =>
                      router.push({ pathname: "/browse", params: { franchise: f.slug } })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Tags */}
          {game.tags && game.tags.length > 0 ? (
            <View className="mt-5">
              <Text className="mb-2 text-sm text-text-muted">Tags</Text>
              <View className="flex-row flex-wrap gap-2">
                {game.tags.map((t) => (
                  <Chip
                    key={t.id}
                    label={t.name}
                    onPress={() => router.push({ pathname: "/browse", params: { tag: t.slug } })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Metadata */}
          <View className="mt-6 rounded-xl bg-bg-elevated p-3">
            <Text className="text-text-dim text-xs">ID #{game.id}</Text>
            {game.created_at ? (
              <Text className="mt-1 text-text-dim text-xs">
                Ajouté {formatRelative(game.created_at)}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Plus de cette franchise */}
        {otherFranchiseGames.length > 0 && primaryFranchise ? (
          <View className="mt-8">
            <Text className="mb-3 px-4 font-bold text-lg text-text">
              Plus de {primaryFranchise.name}
            </Text>
            <Carousel games={otherFranchiseGames} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
