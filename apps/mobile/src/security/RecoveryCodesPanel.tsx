import { AlertTriangle, Check, Copy, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import { useToast } from "@/components/Toast";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { canCopy, copyText } from "./clipboard";

interface RecoveryCodesPanelProps {
  codes: string[];
}

/**
 * Affichage UNIQUE des codes de récupération 2FA. Avertit explicitement que les
 * codes ne seront plus affichés, propose de tout copier (si possible), de les
 * partager via la share sheet native (équivalent mobile du « Télécharger
 * (.txt) » web — l'utilisateur les envoie vers son gestionnaire de mots de
 * passe, ses fichiers, ses notes…) et rend chaque code sélectionnable
 * (long-press). Les codes ne sont jamais loggués ni persistés côté client.
 */
export function RecoveryCodesPanel({ codes }: RecoveryCodesPanelProps) {
  const colors = useColors();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copyable = canCopy();

  const handleCopyAll = async () => {
    tapLight();
    const ok = await copyText(codes.join("\n"));
    if (ok) {
      setCopied(true);
      toast.show("Codes copiés", "success");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.show("Copie indisponible — appuie longuement sur un code", "info");
    }
  };

  const handleShare = async () => {
    tapLight();
    try {
      // Share.share résout aussi quand l'utilisateur annule (dismiss) : pas de
      // toast de succès pour éviter un faux positif. Reject = vrai échec.
      await Share.share({ title: "Codes de récupération gamestackr", message: codes.join("\n") });
    } catch {
      toast.show("Partage indisponible — copie les codes manuellement", "info");
    }
  };

  return (
    <View testID="recovery-codes">
      <View className="flex-row items-start gap-2 rounded-xl border border-danger/40 bg-danger/5 px-4 py-3">
        <AlertTriangle size={18} color={colors.danger} strokeWidth={2.2} />
        <Text className="flex-1 text-sm text-text">
          Conserve ces codes en lieu sûr. Ils te permettront de te connecter si tu perds ton
          application d'authentification. Ils ne seront plus affichés après fermeture de cette
          fenêtre.
        </Text>
      </View>

      <View
        accessibilityRole="list"
        accessibilityLabel={`${codes.length} codes de récupération`}
        className="mt-4 gap-3 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-4"
      >
        {codes.map((code) => (
          <Text key={code} selectable className="font-mono text-base text-text tracking-wider">
            {code}
          </Text>
        ))}
      </View>

      <View className="mt-3 flex-row gap-2">
        {copyable ? (
          <Pressable
            testID="recovery-codes-copy"
            accessibilityRole="button"
            accessibilityLabel="Copier tous les codes de récupération"
            onPress={() => void handleCopyAll()}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated py-3 active:opacity-70"
          >
            {copied ? (
              <Check size={18} color={colors.success} strokeWidth={2.5} />
            ) : (
              <Copy size={18} color={colors.textMuted} strokeWidth={2} />
            )}
            <Text className="font-semibold text-base text-text">
              {copied ? "Copiés" : "Tout copier"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          testID="recovery-codes-share"
          accessibilityRole="button"
          accessibilityLabel="Partager les codes de récupération"
          onPress={() => void handleShare()}
          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated py-3 active:opacity-70"
        >
          <Share2 size={18} color={colors.textMuted} strokeWidth={2} />
          <Text className="font-semibold text-base text-text">Partager</Text>
        </Pressable>
      </View>
    </View>
  );
}
