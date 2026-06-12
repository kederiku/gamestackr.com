import { ArrowDownAZ, Check, Hourglass, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors, useShadow } from "@/lib/useThemeSync";

/** Clés de tri des playlists d'un créateur — miroir du `SortKey` web
 *  (`PlaylistSortToolbar`). Le mapping vers `?ordering=` vit dans la route. */
export type PlaylistSortKey = "recent" | "alpha" | "duration";

interface PlaylistSortMenuProps {
  sort: PlaylistSortKey;
  onChange: (sort: PlaylistSortKey) => void;
}

const OPTIONS = [
  { value: "recent", label: "Récents", Icon: Sparkles },
  { value: "alpha", label: "A → Z", Icon: ArrowDownAZ },
  { value: "duration", label: "Durée", Icon: Hourglass },
] as const;

/**
 * Sélecteur de tri des playlists créateur : trigger pill compact qui ouvre
 * une mini-sheet d'options — même pattern que le `SortMenu` de Browse
 * (pas de dropdown sur mobile : hit area + clip clavier). Équivalent RN du
 * segmented control web `PlaylistSortToolbar` (Récents / A → Z / Durée).
 */
export function PlaylistSortMenu({ sort, onChange }: PlaylistSortMenuProps) {
  const [open, setOpen] = useState(false);
  const colors = useColors();
  const popoverShadow = useShadow("popover");
  const current = OPTIONS.find((o) => o.value === sort) ?? OPTIONS[0];
  const TriggerIcon = current.Icon;

  return (
    <>
      <Pressable
        testID="playlist-sort-trigger"
        onPress={() => {
          tapLight();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Tri actuel : ${current.label}. Tap pour changer`}
        android_ripple={{ color: colors.bgChipActive }}
        style={{
          backgroundColor: colors.bgChip,
          borderRadius: RADIUS.pill,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <TriggerIcon size={14} color={colors.text} />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "500" }}>
            {current.label}
          </Text>
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} className="flex-1 bg-black/50">
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: 32,
              backgroundColor: colors.bgElevated,
              borderRadius: RADIUS.modal,
              overflow: "hidden",
              ...popoverShadow,
            }}
          >
            {OPTIONS.map((opt) => {
              const OptIcon = opt.Icon;
              const selected = opt.value === sort;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    tapLight();
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={opt.label}
                  android_ripple={{ color: colors.bgChip }}
                >
                  {({ pressed }) => (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 14,
                        backgroundColor: pressed ? colors.bgChip : "transparent",
                      }}
                    >
                      <OptIcon size={16} color={selected ? colors.text : colors.textMuted} />
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 15,
                          color: selected ? colors.text : colors.textMuted,
                          fontWeight: selected ? "500" : "400",
                        }}
                      >
                        {opt.label}
                      </Text>
                      {selected ? (
                        <Check size={16} color={colors.accentTo} strokeWidth={2.5} />
                      ) : null}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
