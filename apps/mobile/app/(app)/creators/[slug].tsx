import { Redirect, useLocalSearchParams } from "expo-router";
import { ExternalLink, PackageX } from "lucide-react-native";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { useCreator, usePlaylistsByCreator } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { useColors } from "@/lib/useThemeSync";

export default function CreatorScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useColors();
  const { data: creator, isLoading, isError } = useCreator(slug || undefined);
  const { data: playlistsData, isError: isPlaylistsError } = usePlaylistsByCreator(creator?.id);

  // Pas d'index /creators — fallback sur l'accueil si slug absent.
  if (!slug) return <Redirect href="/(app)/(tabs)" />;

  if (isLoading) {
    return <CreatorSkeleton />;
  }

  if (isError || !creator) {
    return (
      <View className="flex-1 bg-bg">
        <ScreenHeader transparent showBack />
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

  const playlists = playlistsData?.results ?? [];

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader transparent showBack />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="items-center px-4 pt-20 pb-6">
          <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={96} />
          <Text className="mt-4 text-center font-bold text-2xl text-text">{creator.name}</Text>
          {creator.channel_url ? (
            <Pressable
              onPress={() => Linking.openURL(creator.channel_url)}
              className="mt-3 flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
            >
              <ExternalLink size={14} color={colors.text} strokeWidth={2} />
              <Text className="font-medium text-sm text-text">Voir sur YouTube</Text>
            </Pressable>
          ) : null}
          <Text className="mt-3 text-sm text-text-muted">
            {playlists.length} playlist{playlists.length > 1 ? "s" : ""}
          </Text>
        </View>

        {isPlaylistsError ? (
          <EmptyState
            icon={PackageX}
            title="Erreur de chargement"
            description="Impossible de récupérer les playlists du créateur."
          />
        ) : playlists.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucune playlist"
            description="Ce créateur n'a pas encore de playlist enregistrée."
          />
        ) : (
          <View className="gap-3 px-4">
            {playlists.map((playlist) => (
              <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function CreatorSkeleton() {
  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader transparent showBack />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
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
      </ScrollView>
    </View>
  );
}
