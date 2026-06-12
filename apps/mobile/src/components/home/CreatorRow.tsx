import type { PlaylistRow } from "@gamestackr/api-client";
import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { api } from "@/api/queries";
import { CARD_GAP, CARD_WIDTH } from "@/lib/dimensions";
import { tapLight } from "@/lib/haptics";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { CreatorAvatar } from "../CreatorAvatar";
import { SkeletonCard } from "../Skeleton";
import { LetsPlayCard } from "./LetsPlayCard";
import { RowHeader } from "./RowHeader";

/** Seuil minimum de playlists pour qu'un rang creator soit rendu — parité
 *  web (`MIN_PLAYLISTS_PER_ROW` dans apps/web/src/components/home/CreatorRow.tsx).
 *  Aligné avec `MIN_GAMES_PER_ROW` des rangs tag/genre/franchise. */
const MIN_PLAYLISTS_PER_ROW = 10;

interface CreatorRowProps {
  /** Slug du creator — fetch des playlists + lien vers `/creators/<slug>`. */
  slug: string;
  /** Nom affiché dans le header de la row (titre cliquable). */
  title: string;
  /** Nombre total de let's plays visibles du creator (annoté backend via
   *  `?min_playlists=...`). Affiché plutôt que `playlists.length` (qui est
   *  cappé au sample random de l'endpoint). */
  playlistsCount?: number | null;
}

/**
 * Rang creator de la home — card creator + carrousel de ses let's plays
 * (miroir de `apps/web/src/components/home/CreatorRow.tsx`).
 *
 * Adaptation mobile : la card creator est le 1ᵉʳ item de la FlatList
 * horizontale (pas de colonne fixe à gauche comme le web — l'écran est trop
 * étroit pour sacrifier 140px de viewport au scroll). Tap card jeu = 1ʳᵉ
 * vidéo du let's play (LetsPlayCard), tap card creator / titre = fiche
 * `/creators/<slug>`.
 */
export function CreatorRow({ slug, title, playlistsCount }: CreatorRowProps) {
  const { data, isLoading } = api.useCreatorRowPlaylists(slug);
  const reduceMotion = useReduceMotionEnabled();

  // Filtre les playlists inutilisables (sans 1ʳᵉ vidéo ou sans slug de jeu)
  // AVANT le rendu — même garde que le web côté track.
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  // Collapse : on s'appuie sur `playlistsCount` (compteur réel) si dispo —
  // sinon fallback sur la taille du sample. Parité web.
  const effectiveCount = playlistsCount ?? playlists.length;
  if (!isLoading && effectiveCount < MIN_PLAYLISTS_PER_ROW) return null;

  const displayCount = playlistsCount ?? playlists.length;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(ANIMATION_DURATIONS.normal)}
      className="mb-7"
    >
      <RowHeader eyebrow="Creator" title={title} count={displayCount} to={`/creators/${slug}`} />
      {isLoading ? (
        <View className="flex-row gap-3 px-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} width={CARD_WIDTH} />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={playlists}
          keyExtractor={(p) => String(p.id)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: CARD_GAP }}
          ListHeaderComponent={
            <CreatorCard slug={slug} title={title} displayCount={displayCount} />
          }
          renderItem={({ item }) => <CreatorPlaylistCard playlist={item} />}
        />
      )}
    </Animated.View>
  );
}

/** Card creator en tête du carrousel — avatar (fallback initiale sur
 *  gradient via CreatorAvatar) + nom + compteur. Tap = fiche creator. */
function CreatorCard({
  slug,
  title,
  displayCount,
}: {
  slug: string;
  title: string;
  displayCount: number;
}) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Voir la fiche du creator ${title}`}
      onPress={() => {
        tapLight();
        router.push(`/creators/${slug}`);
      }}
      style={{ width: CARD_WIDTH, marginRight: CARD_GAP }}
      className="aspect-[2/3] items-center justify-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated p-4 active:opacity-70"
    >
      <CreatorAvatar name={title} size={64} />
      <View className="items-center">
        <Text numberOfLines={1} className="font-medium text-sm text-text">
          {title}
        </Text>
        <Text className="mt-0.5 font-mono text-[10px] text-text-dim uppercase tracking-wide">
          {displayCount} let's plays
        </Text>
      </View>
    </Pressable>
  );
}

function CreatorPlaylistCard({ playlist }: { playlist: PlaylistRow }) {
  // Garde-fou TS — déjà filtré dans CreatorRow.
  if (!playlist.first_video_youtube_id || !playlist.game.slug) return null;
  return (
    <LetsPlayCard
      slug={playlist.game.slug}
      name={playlist.game.name}
      assets={playlist.game.assets}
      year={playlist.game.first_release_year}
      category={playlist.game.category ?? null}
      playlistId={playlist.id}
      firstVideoYoutubeId={playlist.first_video_youtube_id}
      width={CARD_WIDTH}
    />
  );
}
