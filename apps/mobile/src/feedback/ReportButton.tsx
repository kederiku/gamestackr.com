import { Flag } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { ReportModal, type ReportTarget } from "@/feedback/ReportModal";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface ReportButtonProps {
  target: ReportTarget;
}

/**
 * Bouton discret « Signaler une erreur » (fiches) / « Signaler un problème »
 * (vidéos) — contrôle la visibilité de `ReportModal`. Volontairement sobre
 * (texte dim + icône) : c'est une action de dernier recours, pas un CTA.
 */
export function ReportButton({ target }: ReportButtonProps) {
  const [visible, setVisible] = useState(false);
  // Lazy-mount : la modale (et ses hooks — token query, useMe, toast) n'est
  // montée qu'au premier tap, pas sur chaque fiche affichée. Une fois ouverte
  // elle reste montée (fade-out propre à la fermeture).
  const [mounted, setMounted] = useState(false);
  const colors = useColors();
  const label = target.kind === "video" ? "Signaler un problème" : "Signaler une erreur";

  return (
    <>
      <Pressable
        testID="report-button"
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          tapLight();
          setMounted(true);
          setVisible(true);
        }}
        hitSlop={8}
        className="flex-row items-center gap-1.5 self-start py-1 active:opacity-60"
      >
        <Flag size={14} color={colors.textDim} strokeWidth={2} />
        <Text className="text-text-dim text-xs">{label}</Text>
      </Pressable>
      {mounted ? (
        <ReportModal target={target} visible={visible} onClose={() => setVisible(false)} />
      ) : null}
    </>
  );
}
