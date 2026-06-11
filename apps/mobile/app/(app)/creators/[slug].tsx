import type { components } from "@gamestackr/api-types";
import { Redirect, useLocalSearchParams } from "expo-router";
import { ExternalLink, PackageX } from "lucide-react-native";
import { useCallback, useMemo, useRef } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

type Playlist = components["schemas"]["Playlist"];

/** Offset (px) auquel le sticky header se révèle. Calé pour matcher la fin
 *  de la zone hero (avatar 96px + paddingTop ~80px + nom + bouton + count). */
const HERO_REVEAL_AT = 180;

export default function CreatorScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useColors();
  // Tous les hooks en début de fonction (Rules of Hooks). Les guards (redirect,
  // loading, error) viennent ensuite — chaque branche peut return sans risque.
  const { data: creator, isLoading: isCreatorLoading, isError } = api.useCreator(slug || undefined);
  const {
    data: playlistsData,
    isError: isPlaylistsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: isPlaylistsLoading,
  } = api.usePlaylistsByCreatorInfinite(creator?.id);

  // Scroll handler partagé entre la FlatList et ScreenHeader pour driver
  // le fade-in du sticky header.
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  // Lock anti-double-fire sur onEndReached (cf. fix M2 sur Browse).
  const fetchingRef = useRef(false);
  const handleEndReached = useCallback(() => {
    if (fetchingRef.current || !hasNextPage || isFetchingNextPage) return;
    fetchingRef.current = true;
    void fetchNextPage().finally(() => {
      fetchingRef.current = false;
    });
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const playlists = useMemo<Playlist[]>(
    () => playlistsData?.pages.flatMap((p) => p.results) ?? [],
    [playlistsData],
  );

  // Mémoïsés : une fonction inline serait recréée à chaque render et casserait
  // l'optimisation de la FlatList (re-render de toutes les rows).
  const keyExtractor = useCallback((item: Playlist) => String(item.id), []);
  const renderItem = useCallback(
    ({ item }: { item: Playlist }) => (
      <View className="px-4 pb-3">
        <PlaylistAccordion playlist={item} variant="game" />
      </View>
    ),
    [],
  );

  // Pas d'index /creators — fallback sur l'accueil si slug absent.
  if (!slug) return <Redirect href="/(app)/(tabs)" />;

  if (isCreatorLoading) {
    return <CreatorSkeleton />;
  }

  if (isError || !creator) {
    return (
      <View className="flex-1 bg-bg">
        <ScreenHeader transparent showBack backVariant="overlay" />
        <View className="flex-1 items-center justify-center">
          <EmptyState
            icon={PackageX}
            title="Créateur introuvable"
            description="Ce créateur n'existe pas ou a été retiré."
          />
        </View>
      </View>
    );
  }

  const openChannel = () => {
    if (creator.channel_url) void Linking.openURL(creator.channel_url);
  };

  // Sticky header content : avatar compact + nom + bouton YouTube (si dispo).
  // Apparaît en fade quand l'utilisateur scrolle au-delà de HERO_REVEAL_AT.
  const stickyTitleNode = (
    <View className="flex-row items-center gap-2">
      <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={28} />
      <Text numberOfLines={1} className="flex-1 font-bold text-base text-text">
        {creator.name}
      </Text>
    </View>
  );
  const stickyTrailing = creator.channel_url ? (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Ouvrir la chaîne YouTube"
      onPress={() => {
        tapLight();
        openChannel();
      }}
      className="size-10 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
    >
      <ExternalLink size={16} color={colors.text} strokeWidth={2} />
    </Pressable>
  ) : null;

  const Hero = (
    <View className="items-center px-4 pt-20 pb-6">
      <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={96} />
      <Text className="mt-4 text-center font-bold text-2xl text-text">{creator.name}</Text>
      {creator.channel_url ? (
        <Pressable
          onPress={() => {
            tapLight();
            openChannel();
          }}
          className="mt-3 flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
        >
          <ExternalLink size={14} color={colors.text} strokeWidth={2} />
          <Text className="font-medium text-sm text-text">Voir sur YouTube</Text>
        </Pressable>
      ) : null}
      <Text className="mt-3 text-sm text-text-muted">
        {playlists.length}
        {hasNextPage ? "+" : ""} playlist{playlists.length > 1 ? "s" : ""}
      </Text>
    </View>
  );

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        transparent
        showBack
        backVariant="overlay"
        scrollY={scrollY}
        revealAt={HERO_REVEAL_AT}
        titleNode={stickyTitleNode}
        trailingNode={stickyTrailing}
      />
      <Animated.FlatList
        testID="creator-flatlist"
        data={playlists}
        keyExtractor={keyExtractor}
        ListHeaderComponent={Hero}
        renderItem={renderItem}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isPlaylistsLoading ? (
            <View className="gap-3 px-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} style={{ height: 72, borderRadius: 16 }} />
              ))}
            </View>
          ) : isPlaylistsError ? (
            <EmptyState
              icon={PackageX}
              title="Erreur de chargement"
              description="Impossible de récupérer les playlists du créateur."
            />
          ) : (
            <EmptyState
              icon={PackageX}
              title="Aucune playlist"
              description="Ce créateur n'a pas encore de playlist enregistrée."
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className="py-4">
              <ActivityIndicator color={colors.accentTo} />
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function CreatorSkeleton() {
  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader transparent showBack backVariant="overlay" />
      <View className="items-center px-4 pt-20 pb-6">
        <Skeleton style={{ width: 96, height: 96, borderRadius: 48 }} />
        <Skeleton style={{ marginTop: 16, width: 180, height: 24, borderRadius: 6 }} />
        <Skeleton style={{ marginTop: 12, width: 140, height: 32, borderRadius: 16 }} />
      </View>
      <View className="gap-3 px-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} style={{ height: 72, borderRadius: 16 }} />
        ))}
      </View>
    </View>
  );
}
