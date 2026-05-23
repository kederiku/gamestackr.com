import type { AgeRating } from "@gamestackr/api-client";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { PackageX, ShieldAlert } from "lucide-react-native";
import { useMemo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useAgeRatings } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { tapLight } from "@/lib/haptics";

/** Offset (px) auquel le sticky header révèle le titre "Classifications". */
const HERO_REVEAL_AT = 140;

interface OrganizationGroup {
  organization: string;
  ratings: AgeRating[];
}

/**
 * Index des classifications groupées par organisme (PEGI / ESRB / USK / CERO).
 * Mirror RN du `/age-ratings` web — tri intra-bucket par valeur numérique du
 * code (PEGI 3 → 7 → 12 → 16 → 18) puis fallback alpha.
 */
export default function AgeRatingsIndexScreen() {
  const router = useRouter();
  const { data: ratings, isLoading, isError } = useAgeRatings();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const groups = useMemo<OrganizationGroup[]>(() => {
    if (!ratings) return [];

    const buckets = new Map<string, AgeRating[]>();
    for (const r of ratings) {
      // organization est un objet nested {id, code, name, slug} — group par code.
      const orgCode = r.organization.code;
      if (!buckets.has(orgCode)) buckets.set(orgCode, []);
      buckets.get(orgCode)?.push(r);
    }

    for (const list of buckets.values()) {
      list.sort((a, b) => {
        const na = Number.parseInt(a.code, 10);
        const nb = Number.parseInt(b.code, 10);
        const aIsNum = Number.isFinite(na);
        const bIsNum = Number.isFinite(nb);
        if (aIsNum && bIsNum) return na - nb;
        if (aIsNum) return -1;
        if (bIsNum) return 1;
        return a.code.localeCompare(b.code, "fr");
      });
    }

    return [...buckets.entries()]
      .map(([organization, list]) => ({ organization, ratings: list }))
      .sort((a, b) => a.organization.localeCompare(b.organization, "fr"));
  }, [ratings]);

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
        <ScreenHeader showBack title="Classifications" />
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Erreur de chargement"
            description="Impossible de charger les classifications."
          />
        </View>
      </View>
    );
  }

  const total = ratings?.length ?? 0;

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        transparent
        showBack
        title="Classifications"
        scrollY={scrollY}
        revealAt={HERO_REVEAL_AT}
      />
      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="px-4 pt-20 pb-4">
          <Text className="font-bold text-3xl text-text">Classifications</Text>
          <Text className="mt-2 text-sm text-text-muted">
            Toutes les classifications d'âge des jeux, regroupées par organisme.
          </Text>
          <Text className="mt-1 text-text-dim text-xs">
            {total} classification{total > 1 ? "s" : ""} · {groups.length} organisme
            {groups.length > 1 ? "s" : ""}
          </Text>
        </View>

        {groups.length === 0 ? (
          <View className="items-center px-6 pt-12">
            <EmptyState
              icon={PackageX}
              title="Aucune classification"
              description="Aucune classification n'est encore référencée."
            />
          </View>
        ) : (
          <View className="gap-7">
            {groups.map((group) => (
              <View key={group.organization}>
                <View className="mb-3 flex-row items-baseline gap-2 px-4">
                  <Text className="font-bold text-text text-xl">{group.organization}</Text>
                  <Text className="text-text-dim text-xs">
                    {group.ratings.length} rating{group.ratings.length > 1 ? "s" : ""}
                  </Text>
                </View>

                <View className="gap-2 px-4">
                  {group.ratings.map((r) => (
                    <RatingRow
                      key={r.id}
                      rating={r}
                      onPress={() => {
                        tapLight();
                        router.push({
                          pathname: "/age-ratings/[slug]",
                          params: { slug: r.slug ?? "" },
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

interface RatingRowProps {
  rating: AgeRating;
  onPress: () => void;
}

function RatingRow({ rating, onPress }: RatingRowProps) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-xl bg-bg-elevated/50 p-3 active:bg-bg-elevated"
    >
      <View className="size-10 items-center justify-center rounded-lg bg-bg-chip">
        {rating.image ? (
          <Image
            source={{ uri: rating.image }}
            style={{ width: 28, height: 28, borderRadius: 4 }}
            contentFit="contain"
          />
        ) : (
          <ShieldAlert size={18} color="#94a3b8" strokeWidth={2} />
        )}
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-medium text-base text-text">
          {rating.label}
        </Text>
        <Text numberOfLines={1} className="text-text-dim text-xs">
          {rating.code}
        </Text>
      </View>
      <Text className="text-text-dim text-base">›</Text>
    </Pressable>
  );
}
