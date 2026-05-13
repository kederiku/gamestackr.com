import type { Platform } from "@gamestackr/api-client";
import { useRouter } from "expo-router";
import { Gamepad2, PackageX } from "lucide-react-native";
import { useMemo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { usePlatforms } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { tapLight } from "@/lib/haptics";

/** Offset (px) auquel le sticky header révèle le titre "Plateformes". */
const HERO_REVEAL_AT = 140;

interface ManufacturerGroup {
  /** Pseudo-id : pk Company quand connu, 0 pour le bucket "sans constructeur". */
  id: number;
  name: string;
  /** Slug Company → linke vers /studios/<slug>. Vide pour le bucket sans constructeur. */
  slug: string | null;
  platforms: Platform[];
}

/**
 * Index des plateformes groupées par constructeur (Sony, Microsoft,
 * Nintendo…). Mirror RN du `/platforms` web — même logique de groupement
 * (release_year DESC dans chaque groupe, "sans constructeur" en fin de
 * liste). Layout natif : ScrollView avec sections + cards à la volée.
 */
export default function PlatformsIndexScreen() {
  const router = useRouter();
  const { data: platforms, isLoading, isError } = usePlatforms();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const groups = useMemo<ManufacturerGroup[]>(() => {
    if (!platforms) return [];

    const buckets = new Map<number, ManufacturerGroup>();
    for (const p of platforms) {
      const key = p.manufacturer?.id ?? 0;
      if (!buckets.has(key)) {
        buckets.set(key, {
          id: key,
          name: p.manufacturer?.name ?? "Autres",
          slug: p.manufacturer?.slug ?? null,
          platforms: [],
        });
      }
      buckets.get(key)?.platforms.push(p);
    }

    for (const g of buckets.values()) {
      g.platforms.sort((a, b) => {
        const yearDiff = (b.release_year ?? 0) - (a.release_year ?? 0);
        if (yearDiff !== 0) return yearDiff;
        return a.name.localeCompare(b.name, "fr");
      });
    }

    return [...buckets.values()].sort((a, b) => {
      if (a.id === 0) return 1;
      if (b.id === 0) return -1;
      return a.name.localeCompare(b.name, "fr");
    });
  }, [platforms]);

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
        <ScreenHeader showBack title="Plateformes" />
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Erreur de chargement"
            description="Impossible de charger la liste des plateformes."
          />
        </View>
      </View>
    );
  }

  const total = platforms?.length ?? 0;

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        transparent
        showBack
        title="Plateformes"
        scrollY={scrollY}
        revealAt={HERO_REVEAL_AT}
      />
      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="px-4 pt-20 pb-4">
          <Text className="font-bold text-3xl text-text">Plateformes</Text>
          <Text className="mt-2 text-sm text-text-muted">
            Toutes les plateformes de jeu, regroupées par constructeur.
          </Text>
          <Text className="mt-1 text-text-dim text-xs">
            {total} plateforme{total > 1 ? "s" : ""} · {groups.length} constructeur
            {groups.length > 1 ? "s" : ""}
          </Text>
        </View>

        {groups.length === 0 ? (
          <View className="items-center px-6 pt-12">
            <EmptyState
              icon={PackageX}
              title="Aucune plateforme"
              description="Aucune plateforme n'est encore référencée."
            />
          </View>
        ) : (
          <View className="gap-7">
            {groups.map((group) => (
              <View key={group.id}>
                <View className="mb-3 flex-row items-baseline gap-2 px-4">
                  {group.slug ? (
                    <Pressable
                      onPress={() => {
                        tapLight();
                        router.push({
                          pathname: "/studios/[slug]",
                          params: { slug: group.slug ?? "" },
                        });
                      }}
                    >
                      <Text className="font-bold text-text text-xl">{group.name}</Text>
                    </Pressable>
                  ) : (
                    <Text className="font-bold text-text text-xl">{group.name}</Text>
                  )}
                  <Text className="text-text-dim text-xs">
                    {group.platforms.length} plateforme{group.platforms.length > 1 ? "s" : ""}
                  </Text>
                </View>

                <View className="gap-2 px-4">
                  {group.platforms.map((p) => (
                    <PlatformRow
                      key={p.id}
                      platform={p}
                      onPress={() => {
                        tapLight();
                        router.push({
                          pathname: "/platforms/[slug]",
                          params: { slug: p.slug ?? "" },
                        });
                      }}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
      </Animated.ScrollView>
    </View>
  );
}

interface PlatformRowProps {
  platform: Platform;
  onPress: () => void;
}

function PlatformRow({ platform, onPress }: PlatformRowProps) {
  const subtitle =
    platform.abbreviation && platform.abbreviation !== platform.name
      ? `${platform.abbreviation}${platform.release_year ? ` · ${platform.release_year}` : ""}`
      : platform.release_year
        ? `Sortie ${platform.release_year}`
        : null;

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-xl bg-bg-elevated/50 p-3 active:bg-bg-elevated"
    >
      <View className="size-10 items-center justify-center rounded-lg bg-bg-chip">
        <Gamepad2 size={18} color="#94a3b8" strokeWidth={2} />
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-medium text-base text-text">
          {platform.name}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="text-text-dim text-xs">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text className="text-text-dim text-base">›</Text>
    </Pressable>
  );
}
