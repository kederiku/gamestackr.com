import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { usePlaylistsByGame } from "@/api/queries";
import { useColors } from "@/lib/useThemeSync";
import { PlaylistAccordion } from "./PlaylistAccordion";
import { Skeleton } from "./Skeleton";

type Playlist = components["schemas"]["Playlist"];
type SortKey = "recent" | "alpha";

interface PlaylistsSectionProps {
  gameId: number;
}

export function PlaylistsSection({ gameId }: PlaylistsSectionProps) {
  const colors = useColors();
  const [sort, setSort] = useState<SortKey>("recent");
  const { data, isLoading } = usePlaylistsByGame(gameId);

  const playlists: Playlist[] = useMemo(() => {
    if (!data?.results) return [];
    const sorted = [...data.results];
    if (sort === "alpha") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    } else {
      sorted.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    }
    return sorted;
  }, [data, sort]);

  if (isLoading) {
    return (
      <View className="mt-7 gap-3 px-4">
        <Skeleton style={{ height: 24, width: "40%", borderRadius: 6 }} />
        <Skeleton style={{ height: 64, borderRadius: 12 }} />
        <Skeleton style={{ height: 64, borderRadius: 12 }} />
      </View>
    );
  }

  if (playlists.length === 0) return null;

  return (
    <View className="mt-7">
      <View className="mb-3 flex-row items-center justify-between px-4">
        <Text className="font-bold text-lg text-text">Let's play</Text>
        <Pressable
          onPress={() => setSort((s) => (s === "recent" ? "alpha" : "recent"))}
          className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
        >
          {sort === "recent" ? (
            <Clock size={14} color={colors.text} strokeWidth={2} />
          ) : (
            <ArrowDownAZ size={14} color={colors.text} strokeWidth={2} />
          )}
          <Text className="font-medium text-sm text-text">
            {sort === "recent" ? "Récents" : "A → Z"}
          </Text>
        </Pressable>
      </View>
      <View className="gap-3 px-4">
        {playlists.map((playlist) => (
          <PlaylistAccordion key={playlist.id} playlist={playlist} />
        ))}
      </View>
    </View>
  );
}
