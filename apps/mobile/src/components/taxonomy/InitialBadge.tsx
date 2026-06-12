import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";

interface InitialBadgeProps {
  /** Nom dont on extrait l'initiale (1ʳᵉ lettre, uppercase). */
  name: string;
  /** Côté du carré en pts (40 = row d'index, 72 = hero de hub). */
  size?: number;
}

/**
 * Badge carré gradient brand avec l'initiale — signature visuelle des
 * franchises (parité avec FranchisesIndexListCard / FranchiseHubPage web,
 * qui n'ont pas de logo contrairement aux studios).
 */
export function InitialBadge({ name, size = 40 }: InitialBadgeProps) {
  const initial = name.charAt(0).toUpperCase();
  return (
    <LinearGradient
      colors={[...GRADIENT_COLORS]}
      start={GRADIENT_START}
      end={GRADIENT_END}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.25),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        aria-hidden
        style={{ fontSize: Math.round(size * 0.45), lineHeight: Math.round(size * 0.55) }}
        className="font-semibold text-white"
      >
        {initial}
      </Text>
    </LinearGradient>
  );
}
