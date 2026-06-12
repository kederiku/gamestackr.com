import type { FavoriteEntry } from "@gamestackr/api-client";
import { Bookmark, BookmarkCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { useFavorites } from "@/favorites/useFavorites";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

const LABELS: Record<FavoriteEntry["type"], { add: string; added: string }> = {
  video: { add: "Ajouter à ma file", added: "Dans ma file" },
  game: { add: "Sauvegarder", added: "Sauvegardé" },
};

interface FavoriteButtonProps {
  /** Snapshot complet de la cible (porte la donnée de rendu pour le path
   *  local anonyme) — même contrat que le FavoriteButton web. */
  entry: FavoriteEntry;
  /** `pill` = icône + label (lecteur) ; `icon` = icône seule (hero jeu). */
  variant?: "pill" | "icon";
}

/**
 * Bouton favori mobile (toggle) — branché sur `useFavorites` (AsyncStorage
 * anonyme OU API connecté, transparent). Aucun mur de connexion : un visiteur
 * anonyme sauvegarde en local, migré au login. État optimiste local pour un
 * retour instantané même sur le path remote (mutation + invalidation
 * asynchrones).
 */
export function FavoriteButton({ entry, variant = "pill" }: FavoriteButtonProps) {
  const colors = useColors();
  const { isFavorite, toggle } = useFavorites();

  const active = isFavorite(entry.type, entry.targetId);
  // Override optimiste : reflète le tap immédiatement, puis se réaligne sur la
  // vérité (cache / AsyncStorage) une fois propagée.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const shown = optimistic ?? active;

  useEffect(() => {
    if (optimistic !== null && optimistic === active) setOptimistic(null);
  }, [optimistic, active]);

  const labels = LABELS[entry.type];
  const label = shown ? labels.added : labels.add;
  const Icon = shown ? BookmarkCheck : Bookmark;

  const onPress = () => {
    tapLight();
    setOptimistic(!shown);
    toggle(entry);
  };

  if (variant === "icon") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: shown }}
        accessibilityLabel={label}
        onPress={onPress}
        className={`size-11 items-center justify-center rounded-full border active:opacity-70 ${
          shown ? "border-accent-to/40 bg-accent-to/15" : "border-white/10 bg-black/40"
        }`}
      >
        <Icon size={18} strokeWidth={2} color={colors.text} />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: shown }}
      accessibilityLabel={label}
      onPress={onPress}
      className={`h-9 flex-row items-center gap-1.5 self-start rounded-full border px-3.5 active:opacity-70 ${
        shown ? "border-accent-to/40 bg-accent-to/10" : "border-bg-divider bg-bg-chip"
      }`}
    >
      <Icon size={14} strokeWidth={2} color={shown ? colors.accentTo : colors.textMuted} />
      <Text className={`font-medium text-[13px] ${shown ? "text-text" : "text-text-muted"}`}>
        {label}
      </Text>
    </Pressable>
  );
}
