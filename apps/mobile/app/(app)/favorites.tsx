import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Bookmark, X } from "lucide-react-native";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useAuthStore } from "@/auth/store";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { useFavorites } from "@/favorites/useFavorites";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

/**
 * Écran « Ma file » (`/favorites`) — favoris de l'utilisateur en DEUX sections
 * distinctes : « Jeux » (jaquettes portrait, grille 3 colonnes) et « Let's Play »
 * (vidéos 16:9, miniature + titre + jeu). Jamais mélangés — parité avec la page
 * web `/favorites`.
 *
 * REMOTE-only (Phase B) : un visiteur anonyme voit un appel à se connecter
 * (pas de file locale en v1 — parité anonyme différée en Phase C). Poussé depuis
 * la section « Mon activité » du Profil.
 */
export default function FavoritesScreen() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const { games, videos, isLoading, remove } = useFavorites();
  const { width: windowWidth } = useWindowDimensions();

  // Grille jeux : 3 colonnes (jaquettes portrait denses sur téléphone).
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP * 2) / 3;

  const total = games.length + videos.length;

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader showBack title="Ma file" />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: GRID_PADDING,
          paddingBottom: 40,
          paddingTop: 8,
        }}
      >
        {status === "unauthenticated" ? (
          <EmptyState
            icon={Bookmark}
            title="Connecte-toi pour retrouver ta file"
            description="Tes jeux et Let's Play sauvegardés te suivent sur tous tes appareils."
            action={<Button label="Se connecter" onPress={() => router.push("/login")} />}
          />
        ) : isLoading ? (
          <View className="flex-row flex-wrap" style={{ gap: GRID_GAP }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="aspect-[2/3] rounded-lg" style={{ width: cardWidth }} />
            ))}
          </View>
        ) : total === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Ta file est vide"
            description="Ajoute des jeux et des Let's Play avec le bouton « Ajouter à ma file »."
          />
        ) : (
          <View className="gap-10 pt-2">
            {games.length > 0 ? (
              <FavoritesSection title="Jeux" count={games.length}>
                <View className="flex-row flex-wrap" style={{ gap: GRID_GAP }}>
                  {games.map((fav) =>
                    fav.game.slug ? (
                      <View key={fav.id} style={{ width: cardWidth }}>
                        <GameCardGrid
                          slug={fav.game.slug}
                          name={fav.game.name}
                          assets={fav.game.assets}
                          width={cardWidth}
                        />
                        <RemoveButton label={fav.game.name} onPress={() => remove(fav.id)} />
                      </View>
                    ) : null,
                  )}
                </View>
              </FavoritesSection>
            ) : null}

            {videos.length > 0 ? (
              <FavoritesSection title="Let's Play" count={videos.length}>
                <View className="gap-3">
                  {videos.map((fav) => (
                    <FavoriteVideoCard
                      key={fav.id}
                      name={fav.video.name}
                      gameName={fav.video.game_name}
                      thumbnailUrl={fav.video.thumbnail_url}
                      onPress={() =>
                        router.push({
                          pathname: "/playlists/[id]/videos/[youtubeId]",
                          params: {
                            id: String(fav.video.playlist_id),
                            youtubeId: fav.video.youtube_id,
                          },
                        })
                      }
                      onRemove={() => remove(fav.id)}
                    />
                  ))}
                </View>
              </FavoritesSection>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function FavoritesSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <View>
      <View className="mb-4 flex-row items-baseline gap-2">
        <Text className="font-bold text-text text-xl">{title}</Text>
        <Text className="font-medium text-text-dim text-xs">{count}</Text>
      </View>
      {children}
    </View>
  );
}

/** Bouton retrait (X) superposé en haut à droite d'une card favori. */
function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Retirer ${label} de ma file`}
      onPress={() => {
        tapLight();
        onPress();
      }}
      hitSlop={6}
      className="absolute top-1.5 right-1.5 size-7 items-center justify-center rounded-full bg-black/65 active:opacity-70"
    >
      <X size={15} color="white" strokeWidth={2.5} />
    </Pressable>
  );
}

interface FavoriteVideoCardProps {
  name: string;
  gameName: string;
  thumbnailUrl: string;
  onPress: () => void;
  onRemove: () => void;
}

/** Card vidéo favorite — miniature 16:9 à gauche, titre + jeu à droite. Tap
 *  ouvre le lecteur ; X retire de la file. */
function FavoriteVideoCard({
  name,
  gameName,
  thumbnailUrl,
  onPress,
  onRemove,
}: FavoriteVideoCardProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lire ${name}`}
      onPress={() => {
        tapLight();
        onPress();
      }}
      className="flex-row items-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated p-2.5 active:opacity-80"
    >
      <View className="aspect-video w-32 overflow-hidden rounded-lg bg-bg-chip">
        <Image
          source={{ uri: thumbnailUrl }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={150}
        />
      </View>
      <View className="min-w-0 flex-1 pr-1">
        <Text className="text-text-muted text-xs" numberOfLines={1}>
          {gameName}
        </Text>
        <Text className="mt-0.5 font-semibold text-sm text-text" numberOfLines={2}>
          {name}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Retirer ${name} de ma file`}
        onPress={() => {
          tapLight();
          onRemove();
        }}
        hitSlop={8}
        className="size-8 items-center justify-center rounded-full active:opacity-60"
      >
        <X size={16} color={colors.textMuted} strokeWidth={2.5} />
      </Pressable>
    </Pressable>
  );
}
