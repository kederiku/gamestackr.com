import type { FavoriteTarget } from "@gamestackr/api-client";
import { useRouter } from "expo-router";
import { Bookmark, BookmarkCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { useAuthStore } from "@/auth/store";
import { useToast } from "@/components/Toast";
import { useFavorites } from "@/favorites/useFavorites";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

const LABELS: Record<FavoriteTarget["type"], { add: string; added: string }> = {
  video: { add: "Ajouter à ma file", added: "Dans ma file" },
  game: { add: "Sauvegarder", added: "Sauvegardé" },
};

interface FavoriteButtonProps {
  /** Cible `{ type, id }` — `id` = pk Django (Game.id ou Video.id). */
  target: FavoriteTarget;
  /** `pill` = icône + label (lecteur) ; `icon` = icône seule (hero jeu). */
  variant?: "pill" | "icon";
}

/**
 * Bouton favori mobile (toggle) — branché sur `useFavorites` (remote-only en
 * Phase B). État optimiste local pour un retour instantané. Un visiteur ANONYME
 * est poussé au login (pas de favoris locaux en v1 — parité anonyme en Phase C).
 */
export function FavoriteButton({ target, variant = "pill" }: FavoriteButtonProps) {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const toast = useToast();
  const colors = useColors();
  const { isFavorite, toggle } = useFavorites();

  const active = isFavorite(target);
  // Override optimiste : reflète le clic immédiatement, puis se réaligne sur la
  // vérité serveur une fois la mutation propagée.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const shown = optimistic ?? active;

  useEffect(() => {
    if (optimistic !== null && optimistic === active) setOptimistic(null);
  }, [optimistic, active]);

  const labels = LABELS[target.type];
  const label = shown ? labels.added : labels.add;
  const Icon = shown ? BookmarkCheck : Bookmark;

  const onPress = () => {
    tapLight();
    if (status !== "authenticated") {
      toast.show("Connecte-toi pour sauvegarder", "info");
      router.push("/login");
      return;
    }
    setOptimistic(!shown);
    toggle(target);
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
