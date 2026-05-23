import {
  ArrowDownAZ,
  ArrowDownNarrowWide,
  ArrowDownZA,
  ArrowUpNarrowWide,
  Check,
  Clock,
} from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { RADIUS } from "@/lib/theme";
import type { Ordering } from "@/lib/useBrowseFilters";
import { useColors, useShadow } from "@/lib/useThemeSync";

interface SortMenuProps {
  ordering: Ordering;
  onChange: (ordering: Ordering) => void;
}

const OPTIONS = [
  { value: "-created_at", label: "Récents", Icon: Clock },
  { value: "name", label: "A → Z", Icon: ArrowDownAZ },
  { value: "-name", label: "Z → A", Icon: ArrowDownZA },
  { value: "-first_release_year", label: "Année (récent)", Icon: ArrowDownNarrowWide },
  { value: "first_release_year", label: "Année (ancien)", Icon: ArrowUpNarrowWide },
] as const;

const DEFAULT_OPTION = OPTIONS[0];

/** Sélecteur de tri mobile : trigger pill compact qui ouvre une mini-sheet
 *  d'options. Pas de dropdown traditionnel sur mobile (problème de hit area
 *  + clip avec keyboards).
 *
 *  Pattern children-as-function + View interne pour les rows d'options : le
 *  `style` function form du Pressable ne propage pas le flexDirection sur
 *  Android (cf. fix FilterSection / CheckboxRow). */
export function SortMenu({ ordering, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  const colors = useColors();
  const popoverShadow = useShadow("popover");
  const current = OPTIONS.find((o) => o.value === ordering) ?? DEFAULT_OPTION;
  const TriggerIcon = current.Icon;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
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
              const selected = opt.value === ordering;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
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
