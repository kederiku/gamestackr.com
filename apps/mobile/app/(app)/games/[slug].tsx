import { requireSlug, useGameReleaseSummary } from "@gamestackr/api-client";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowUpRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Button } from "@/components/Button";
import { Carousel } from "@/components/Carousel";
import { Chip } from "@/components/Chip";
import { ChipsSection } from "@/components/ChipsSection";
import { GameImage } from "@/components/GameImage";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { ReleasesSheet } from "@/components/ReleasesSheet";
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
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.id);
  const [releasesSheetOpen, setReleasesSheetOpen] = useState(false);

  // Hook appelé AVANT les early returns pour respecter les rules of hooks.
  const releases = game?.releases ?? [];
  const summary = useGameReleaseSummary(releases);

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

  const visiblePlatforms = summary.platformAbbreviations.slice(0, 5);
  const hiddenPlatforms = summary.platformAbbreviations.length - visiblePlatforms.length;

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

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

          {game.first_release_year || game.category !== "MAIN_GAME" || game.parent_game ? (
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              {game.first_release_year ? (
                <Text className="text-sm text-text-muted">{game.first_release_year}</Text>
              ) : null}
              {game.category !== "MAIN_GAME" ? (
                <Text className="rounded bg-bg-elevated px-2 py-0.5 font-medium text-text-dim text-xs uppercase">
                  {game.category}
                </Text>
              ) : null}
              {game.parent_game ? (
                <Text
                  className="text-accent-from text-sm underline"
                  onPress={() =>
                    router.push({
                      pathname: "/games/[slug]",
                      params: { slug: game.parent_game!.slug ?? "" },
                    })
                  }
                >
                  {game.category === "DLC" || game.category === "EXPANSION"
                    ? `DLC de ${game.parent_game.name}`
                    : `Remake de ${game.parent_game.name}`}
                </Text>
              ) : null}
            </View>
          ) : null}

          {game.description ? (
            <Text className="mt-3 text-base text-text-muted leading-6">{game.description}</Text>
          ) : null}
        </View>

        {/* Walkthroughs (juste après la description, plein-largeur) */}
        <PlaylistsSection gameId={game.id} />

        <View className="px-4">
          <ChipsSection
            title="Genres"
            items={(game.genres ?? []).map((g) => ({ id: g.id, label: g.name }))}
            onSelect={(g) => router.push({ pathname: "/browse", params: { genre: g.id } })}
          />
          <ChipsSection
            title="Franchise"
            items={(game.franchises ?? []).map((f) => ({ id: f.id, label: f.name }))}
            onSelect={(f) => router.push({ pathname: "/browse", params: { franchise: f.id } })}
          />
          <ChipsSection
            title="Tags"
            items={(game.tags ?? []).map((t) => ({ id: t.id, label: t.name }))}
            onSelect={(t) => router.push({ pathname: "/browse", params: { tag: t.id } })}
          />
          <ChipsSection
            title="Studios"
            items={developers.map((c) => ({ id: c.company.id, label: c.company.name }))}
          />
          <ChipsSection
            title="Éditeurs"
            items={publishers.map((c) => ({
              id: `pub-${c.company.id}`,
              label: c.company.name,
            }))}
          />

          {/* Plateformes & sortie : compact summary + bouton qui ouvre le sheet */}
          {releases.length > 0 ? (
            <View className="mt-5">
              <Pressable
                onPress={() => setReleasesSheetOpen(true)}
                className="rounded-xl bg-bg-elevated p-4"
                accessibilityLabel={`Voir les ${releases.length} versions disponibles`}
              >
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <Text className="font-semibold text-text-muted text-xs uppercase tracking-wider">
                      Plateformes & sortie
                    </Text>
                    <View className="mt-1.5 flex-row flex-wrap items-center gap-1">
                      {visiblePlatforms.map((abbr) => (
                        <View key={abbr} className="rounded bg-bg px-1.5 py-0.5">
                          <Text className="font-medium text-text text-xs">{abbr}</Text>
                        </View>
                      ))}
                      {hiddenPlatforms > 0 ? (
                        <Text className="text-text-dim text-xs">+{hiddenPlatforms} autres</Text>
                      ) : null}
                    </View>
                    <Text className="mt-1 text-text-dim text-xs">
                      {summary.earliestYear ? `${summary.earliestYear} · ` : ""}
                      {releases.length} version{releases.length > 1 ? "s" : ""}
                      {summary.worldwideCount > 0 && summary.regionalCount > 0
                        ? ` (${summary.worldwideCount} mondial${summary.worldwideCount > 1 ? "es" : "e"} + ${summary.regionalCount} régional${summary.regionalCount > 1 ? "es" : "e"})`
                        : summary.worldwideCount > 0
                          ? ` mondial${summary.worldwideCount > 1 ? "es" : "e"}`
                          : ` régional${releases.length > 1 ? "es" : "e"}`}
                    </Text>
                  </View>
                  <ArrowUpRight size={18} color={colors.textDim} />
                </View>
              </Pressable>
            </View>
          ) : null}

          {/* Classification */}
          {game.age_ratings && game.age_ratings.length > 0 ? (
            <View className="mt-5">
              <Text className="mb-2 text-sm text-text-muted">Classification</Text>
              <View className="flex-row flex-wrap gap-2">
                {game.age_ratings.map((r) => (
                  <View
                    key={`${r.age_rating.organization}-${r.age_rating.code}`}
                    className="rounded-lg bg-bg-elevated px-3 py-1.5"
                  >
                    <Text className="font-semibold text-sm text-text">{r.age_rating.label}</Text>
                    {r.descriptors.length > 0 ? (
                      <Text className="text-text-dim text-xs">
                        {r.descriptors.map((d) => d.label).join(", ")}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* DLC & extensions */}
          {game.children && game.children.length > 0 ? (
            <View className="mt-5">
              <Text className="mb-2 text-sm text-text-muted">DLC & extensions</Text>
              <View className="flex-row flex-wrap gap-2">
                {game.children.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    onPress={() =>
                      router.push({ pathname: "/games/[slug]", params: { slug: c.slug ?? "" } })
                    }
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

      <ReleasesSheet
        open={releasesSheetOpen}
        onClose={() => setReleasesSheetOpen(false)}
        gameName={game.name}
        releases={releases}
      />
    </View>
  );
}
