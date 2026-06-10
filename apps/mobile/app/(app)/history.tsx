import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { CheckCircle2, MoreVertical, PackageOpen } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from "react-native";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { Button } from "@/components/Button";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { tapLight, tapMedium } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

type WatchSession = components["schemas"]["WatchSession"];

type Tab = "in-progress" | "completed" | "all";

const TABS: { id: Tab; label: string; completed: boolean | undefined }[] = [
  { id: "in-progress", label: "En cours", completed: false },
  { id: "completed", label: "Terminées", completed: true },
  { id: "all", label: "Toutes", completed: undefined },
];

/**
 * Écran `/history` — historique complet des sessions de visionnage (parité avec
 * la page web `/profile/history`).
 *
 * La row « Continuer à regarder » de la home est capée à 10 (dédoublonnée) ; ici
 * la vue exhaustive paginée, filtrable par état (En cours / Terminées / Toutes).
 * REMOTE-only : l'anonyme voit un appel à se connecter. Poussé depuis « Mon
 * activité » du Profil.
 */
export default function HistoryScreen() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const isAuthenticated = status === "authenticated";
  const colors = useColors();

  const [tab, setTab] = useState<Tab>("in-progress");
  const completed = TABS.find((t) => t.id === tab)?.completed;

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } =
    api.useWatchSessionsHistory({ completed, enabled: isAuthenticated });
  const clearAll = api.useClearAllWatchSessions();

  const sessions = useMemo<WatchSession[]>(
    () => data?.pages.flatMap((p) => p.results) ?? [],
    [data],
  );
  const total = data?.pages[0]?.count ?? 0;

  const confirmClear = () => {
    tapMedium();
    Alert.alert(
      "Effacer tout l'historique ?",
      "Toutes tes sessions de visionnage seront définitivement supprimées. Cette action est irréversible.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Effacer tout", style: "destructive", onPress: () => clearAll.mutate() },
      ],
    );
  };

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        showBack
        title="Mon historique"
        trailingNode={
          isAuthenticated && total > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Effacer tout l'historique"
              onPress={confirmClear}
              disabled={clearAll.isPending}
              hitSlop={8}
              className="h-9 items-center justify-center rounded-full border border-danger/40 bg-danger/5 px-3 active:opacity-70"
            >
              <Text className="font-semibold text-danger text-xs">Effacer tout</Text>
            </Pressable>
          ) : null
        }
      />

      {/* Tabs filtre — fixes sous le header (ne scrollent pas avec la liste). */}
      <View className="flex-row gap-2 border-bg-divider border-b px-4">
        {TABS.map((t) => {
          const selected = tab === t.id;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={t.label}
              onPress={() => {
                tapLight();
                setTab(t.id);
              }}
              className="relative px-3 py-3"
            >
              <Text className={`font-medium text-sm ${selected ? "text-text" : "text-text-muted"}`}>
                {t.label}
              </Text>
              {selected ? (
                <View
                  className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                  style={{ backgroundColor: colors.accentTo }}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {!isAuthenticated ? (
        <View className="px-4 pt-4">
          <EmptyState
            icon={PackageOpen}
            title="Connecte-toi pour voir ton historique"
            description="Tes sessions de visionnage te suivent sur tous tes appareils."
            action={<Button label="Se connecter" onPress={() => router.push("/login")} />}
          />
        </View>
      ) : isLoading ? (
        <HistorySkeleton />
      ) : isError ? (
        <View className="px-4 pt-4">
          <EmptyState
            icon={PackageOpen}
            title="Chargement impossible"
            description="On n'a pas pu récupérer ton historique. Réessaie dans un instant."
          />
        </View>
      ) : sessions.length === 0 ? (
        <View className="px-4 pt-4">
          <EmptyState
            icon={PackageOpen}
            title="Rien à afficher"
            description={
              tab === "in-progress"
                ? "Tu n'as pas de session en cours. Lance une vidéo pour commencer."
                : tab === "completed"
                  ? "Tu n'as terminé aucune vidéo pour l'instant."
                  : "Aucune session de visionnage."
            }
          />
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(s) => String(s.id)}
          renderItem={({ item }) => (
            <HistoryRow
              session={item}
              onPress={() =>
                router.push({
                  pathname: "/playlists/[id]/videos/[youtubeId]",
                  params: { id: String(item.playlist_id), youtubeId: item.youtube_id },
                })
              }
            />
          )}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.accentTo} />
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

interface HistoryRowProps {
  session: WatchSession;
  onPress: () => void;
}

/** Card horizontale d'une session — miniature 16:9 + meta + progression. Tap
 *  ouvre le lecteur (reprise au bon timestamp). Menu (⋮) → reset / retrait. */
function HistoryRow({ session, onPress }: HistoryRowProps) {
  const colors = useColors();
  const reset = api.useResetWatchSession();
  const remove = api.useDeleteWatchSession();

  const progress = session.progress_seconds ?? 0;
  const safeProgress = Math.min(Math.max(progress, 0), session.duration_seconds);
  const progressRatio = session.duration_seconds > 0 ? safeProgress / session.duration_seconds : 0;
  const remainingSeconds = Math.max(session.duration_seconds - safeProgress, 0);
  const percent = Math.round(progressRatio * 100);

  const openMenu = () => {
    tapMedium();
    Alert.alert(session.video_title, undefined, [
      { text: "Recommencer du début", onPress: () => reset.mutate(session.id) },
      {
        text: "Retirer de l'historique",
        style: "destructive",
        onPress: () => remove.mutate(session.id),
      },
      { text: "Annuler", style: "cancel" },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Reprendre ${session.video_title}`}
      onPress={() => {
        tapLight();
        onPress();
      }}
      className="flex-row gap-3 rounded-xl border border-bg-divider bg-bg-elevated p-2.5 active:opacity-80"
    >
      <View className="aspect-video w-32 overflow-hidden rounded-lg bg-bg-chip">
        <Image
          source={{ uri: session.video_thumbnail }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={150}
        />
        {session.completed ? (
          <View className="absolute right-1 bottom-1 size-5 items-center justify-center rounded-full bg-emerald-500">
            <CheckCircle2 size={12} color="white" strokeWidth={2.5} />
          </View>
        ) : (
          <View className="absolute right-1 bottom-1 rounded bg-black/75 px-1 py-px">
            <Text className="font-medium text-[10px] text-white">
              {formatDurationLong(remainingSeconds)}
            </Text>
          </View>
        )}
        {!session.completed && progressRatio > 0 ? (
          <View className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <View
              className="h-1"
              style={{ width: `${percent}%`, backgroundColor: colors.accentTo }}
            />
          </View>
        ) : null}
      </View>

      <View className="min-w-0 flex-1 pr-7">
        <Text className="font-medium text-text-dim text-xs uppercase" numberOfLines={1}>
          <Text style={{ color: colors.accentTo }}>
            EP {String(session.ep_num).padStart(2, "0")}
          </Text>
          {"  ·  "}
          {session.game_name}
        </Text>
        <Text className="mt-0.5 font-semibold text-sm text-text" numberOfLines={2}>
          {session.video_title}
        </Text>
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <CreatorAvatar
            name={session.creator_name}
            avatarUrl={session.creator_avatar_url}
            size={16}
          />
          <Text className="text-text-dim text-xs" numberOfLines={1}>
            {session.creator_name}
          </Text>
          <Text className="text-text-faint text-xs">·</Text>
          <Text className="text-xs" style={{ color: colors.accentTo }}>
            {session.completed ? "Vue" : `${percent}%`}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Actions pour ${session.video_title}`}
        onPress={openMenu}
        hitSlop={8}
        className="absolute top-2 right-2 size-8 items-center justify-center rounded-full active:opacity-60"
      >
        <MoreVertical size={16} color={colors.textMuted} strokeWidth={2} />
      </Pressable>
    </Pressable>
  );
}

function HistorySkeleton() {
  return (
    <View className="gap-3 p-4">
      {[0, 1, 2, 3, 4].map((i) => (
        <View
          key={i}
          className="flex-row gap-3 rounded-xl border border-bg-divider bg-bg-elevated p-2.5"
        >
          <Skeleton className="aspect-video w-32 rounded-lg" />
          <View className="flex-1 gap-2 py-1">
            <Skeleton style={{ height: 12, width: "40%", borderRadius: 4 }} />
            <Skeleton style={{ height: 14, width: "90%", borderRadius: 4 }} />
            <Skeleton style={{ height: 12, width: "55%", borderRadius: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}
