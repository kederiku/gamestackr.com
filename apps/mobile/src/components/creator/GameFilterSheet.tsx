import { Check, Gamepad2, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors, useShadow } from "@/lib/useThemeSync";

export interface FilterableGame {
  id: number;
  name: string;
  slug: string;
}

interface GameFilterSheetProps {
  /** Index complet des jeux couverts par le créateur — servi par
   *  `/v1/creators/<slug>/games/` (non paginé), indépendant de la
   *  pagination des playlists. */
  games: readonly FilterableGame[];
  /** Jeu sélectionné (id) ou null = pas de filtre. */
  value: number | null;
  onChange: (gameId: number | null) => void;
}

/** Normalisation casse + diacritiques — même filtre que l'autocomplete web
 *  (`GameFilterAutocomplete`). */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/**
 * Filtre « par jeu » de la fiche créateur — équivalent mobile de
 * `apps/web/src/components/creator/playlists/GameFilterAutocomplete.tsx`.
 *
 * Sur mobile, un autocomplete inline clipperait sous le clavier : on ouvre
 * une sheet (Modal plein écran bas) avec un champ de recherche local + la
 * liste des jeux. La recherche filtre l'index en mémoire (pas de fetch).
 */
export function GameFilterSheet({ games, value, onChange }: GameFilterSheetProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const colors = useColors();
  const popoverShadow = useShadow("popover");
  const insets = useSafeAreaInsets();

  const activeGame = value !== null ? (games.find((g) => g.id === value) ?? null) : null;

  const filteredGames = useMemo(() => {
    const trimmed = normalize(query.trim());
    if (!trimmed) return games;
    return games.filter((g) => normalize(g.name).includes(trimmed));
  }, [games, query]);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  const selectGame = (gameId: number | null) => {
    tapLight();
    onChange(gameId);
    close();
  };

  return (
    <>
      <Pressable
        testID="game-filter-trigger"
        onPress={() => {
          tapLight();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          activeGame ? `Filtré par ${activeGame.name}. Tap pour changer` : "Filtrer par jeu"
        }
        android_ripple={{ color: colors.bgChipActive }}
        style={{
          backgroundColor: activeGame ? colors.bgChipActive : colors.bgChip,
          borderRadius: RADIUS.pill,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Gamepad2 size={14} color={colors.text} />
          <Text
            numberOfLines={1}
            style={{ color: colors.text, fontSize: 14, fontWeight: "500", maxWidth: 140 }}
          >
            {activeGame ? activeGame.name : "Filtrer par jeu"}
          </Text>
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable onPress={close} className="flex-1 bg-black/50">
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: insets.bottom + 16,
              maxHeight: 480,
              backgroundColor: colors.bgElevated,
              borderRadius: RADIUS.modal,
              overflow: "hidden",
              ...popoverShadow,
            }}
          >
            {/* Champ de recherche local (filtre l'index en mémoire). */}
            <View className="flex-row items-center gap-2 border-bg-divider border-b px-4 py-3">
              <Search size={16} color={colors.textMuted} strokeWidth={2} />
              <TextInput
                testID="game-filter-search"
                value={query}
                onChangeText={setQuery}
                placeholder="Rechercher un jeu…"
                placeholderTextColor={colors.textDim}
                autoCorrect={false}
                accessibilityLabel="Rechercher un jeu"
                className="flex-1 py-0 text-base text-text"
                style={{ color: colors.text }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fermer le filtre"
                hitSlop={8}
                onPress={close}
                className="active:opacity-70"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
            </View>

            <FlatList
              testID="game-filter-list"
              data={filteredGames}
              keyExtractor={(g) => String(g.id)}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                // « Tous les jeux » en tête — retire le filtre (équivalent du
                // « Tout afficher » web).
                <Pressable
                  onPress={() => selectGame(null)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: value === null }}
                  accessibilityLabel="Tous les jeux"
                  android_ripple={{ color: colors.bgChip }}
                  className="flex-row items-center gap-3 px-4 py-3.5 active:opacity-70"
                >
                  <Text
                    className={`flex-1 text-[15px] ${
                      value === null ? "font-medium text-text" : "text-text-muted"
                    }`}
                  >
                    Tous les jeux
                  </Text>
                  {value === null ? (
                    <Check size={16} color={colors.accentTo} strokeWidth={2.5} />
                  ) : null}
                </Pressable>
              }
              renderItem={({ item }) => {
                const selected = item.id === value;
                return (
                  <Pressable
                    onPress={() => selectGame(item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={item.name}
                    android_ripple={{ color: colors.bgChip }}
                    className="flex-row items-center gap-3 px-4 py-3.5 active:opacity-70"
                  >
                    <Text
                      numberOfLines={1}
                      className={`flex-1 text-[15px] ${
                        selected ? "font-medium text-text" : "text-text-muted"
                      }`}
                    >
                      {item.name}
                    </Text>
                    {selected ? (
                      <Check size={16} color={colors.accentTo} strokeWidth={2.5} />
                    ) : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <Text className="px-4 py-6 text-center text-sm text-text-muted">
                  Aucun jeu ne correspond.
                </Text>
              }
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
