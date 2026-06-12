import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { Shuffle } from "lucide-react-native";
import { Pressable } from "react-native";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

type Game = components["schemas"]["Game"];

interface SurpriseMeButtonProps {
  /** Jeux actuellement chargés dans le Browse (potentiellement filtrés).
   *  On pick un random parmi eux et on navigue vers sa fiche. */
  games: readonly Game[];
}

/**
 * Bouton « Surprends-moi » — pick aléatoire parmi les jeux chargés du Browse.
 * Miroir mobile de `apps/web/src/components/browse/SurpriseMeButton.tsx`.
 *
 * WHY : feature de découverte ludique qui respecte les filtres actifs — un
 *   utilisateur qui a filtré « RPG + 2020+ » obtient un RPG récent random,
 *   pas un FPS de 1995. Icône seule (pas de label) : la row Filtres/Tri du
 *   sticky header est déjà dense sur téléphone.
 * LIMITE ACCEPTÉE : pool restreint aux pages déjà fetchées (cf. composant
 *   web pour le rationale complet — pas d'endpoint backend `/games/random/`).
 * DEPS : `useRouter` (expo-router), `tapLight`, icône Lucide `Shuffle`,
 *   style aligné sur le bouton Filtres voisin (pill h-48 bg-chip).
 */
export function SurpriseMeButton({ games }: SurpriseMeButtonProps) {
  const router = useRouter();
  const colors = useColors();
  const disabled = games.length === 0;

  const handlePress = () => {
    const random = games[Math.floor(Math.random() * games.length)];
    if (!random?.slug) return;
    tapLight();
    router.push(`/games/${random.slug}`);
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Découvrir un jeu au hasard parmi les résultats"
      accessibilityState={{ disabled }}
      hitSlop={8}
      android_ripple={{ color: colors.bgChipActive }}
      style={{
        backgroundColor: colors.bgChip,
        borderRadius: RADIUS.pill,
        height: 48,
        paddingHorizontal: 12,
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Shuffle size={16} color={colors.text} strokeWidth={2} />
    </Pressable>
  );
}
