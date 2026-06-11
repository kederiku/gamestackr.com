import { Check, Copy } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useToast } from "@/components/Toast";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { canCopy, copyText } from "./clipboard";

interface CopyableValueProps {
  value: string;
  /** Libellé d'accessibilité du bouton copier (ex: "Copier le secret"). */
  copyLabel: string;
  /** testID racine (le bouton reçoit `${testID}-copy`). */
  testID?: string;
  /** Police monospace (secret / codes) — défaut true. */
  mono?: boolean;
}

/**
 * Valeur sensible affichée en clair, sélectionnable (long-press natif) avec un
 * bouton copier optionnel. Si la copie programmatique est indisponible
 * (`expo-clipboard` non installé), le bouton est masqué et le texte reste
 * sélectionnable manuellement — jamais de log de la valeur.
 */
export function CopyableValue({ value, copyLabel, testID, mono = true }: CopyableValueProps) {
  const colors = useColors();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copyable = canCopy();

  const handleCopy = async () => {
    tapLight();
    const ok = await copyText(value);
    if (ok) {
      setCopied(true);
      toast.show("Copié", "success");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.show("Copie indisponible — appuie longuement pour sélectionner", "info");
    }
  };

  return (
    <View
      testID={testID}
      className="flex-row items-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3"
    >
      <Text
        selectable
        className={`flex-1 text-base text-text ${mono ? "font-mono tracking-wider" : ""}`}
      >
        {value}
      </Text>
      {copyable ? (
        <Pressable
          testID={testID ? `${testID}-copy` : undefined}
          accessibilityRole="button"
          accessibilityLabel={copyLabel}
          onPress={() => void handleCopy()}
          hitSlop={8}
          className="size-9 items-center justify-center rounded-lg bg-bg-chip active:opacity-70"
        >
          {copied ? (
            <Check size={18} color={colors.success} strokeWidth={2.5} />
          ) : (
            <Copy size={18} color={colors.textMuted} strokeWidth={2} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}
