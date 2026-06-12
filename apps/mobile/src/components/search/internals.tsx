/**
 * Helpers internes de la recherche globale — composants utilitaires partagés.
 *
 * WHY : miroir mobile de `apps/web/src/components/search/internals.tsx`.
 *   Regroupe les petits composants sans identité produit propre, partagés
 *   entre `GlobalSearchResults` et `GlobalSearchEmptyState`.
 * COMPOSANTS :
 *   - `SearchSection` : header de section "Recherches récentes / Jeux / etc."
 *   - `InitialBadge` : badge initiale + gradient pour items sans visuel
 *     (studios / créateurs / franchises) — couleur par kind pour un signal
 *     visuel discret du type d'entité, cohérent avec le web.
 * DEPS : lucide-react-native (icônes), expo-linear-gradient, useColors.
 */

import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import type { SearchEntityKind } from "./useGlobalSearchData";

interface SearchSectionProps {
  title: string;
  icon: LucideIcon;
  count?: number;
  children: ReactNode;
}

export function SearchSection({ title, icon: Icon, count, children }: SearchSectionProps) {
  const colors = useColors();
  return (
    <View className="border-bg-divider/40 border-b">
      <View className="flex-row items-center gap-2 px-4 pt-4 pb-2">
        <Icon size={12} color={colors.accentTo} strokeWidth={2.25} />
        <Text className="font-semibold text-[11px] text-text-muted uppercase tracking-widest">
          {title}
          {count != null ? <Text className="font-normal text-text-dim"> ({count})</Text> : null}
        </Text>
      </View>
      <View className="pb-1.5">{children}</View>
    </View>
  );
}

// Couleurs sémantiques par type d'entité — mêmes teintes que les gradients
// web (`internals.tsx` : violet/indigo studios, rose/orange créateurs,
// emerald/teal franchises). Valeurs hex car expo-linear-gradient ne consomme
// pas les classes NativeWind.
const KIND_GRADIENTS: Partial<Record<SearchEntityKind, readonly [string, string]>> = {
  company: ["#8b5cf6", "#4f46e5"],
  creator: ["#f43f5e", "#ea580c"],
  franchise: ["#10b981", "#0d9488"],
};

interface InitialBadgeProps {
  name: string;
  kind: SearchEntityKind;
}

/**
 * Petit badge initiale + gradient pour les items sans visuel propre.
 *
 * WHY : Studios / Créateurs / Franchises n'ont pas de cover dans les
 *   résultats. Initiale majuscule sur fond gradient distinctif par kind
 *   ("ah ça c'est un studio, ça un créateur") — parité web.
 */
export function InitialBadge({ name, kind }: InitialBadgeProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  const gradient = KIND_GRADIENTS[kind] ?? GRADIENT_COLORS;
  return (
    <LinearGradient
      colors={gradient}
      start={GRADIENT_START}
      end={GRADIENT_END}
      style={{
        width: 36,
        height: 36,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text className="font-bold text-white text-xs">{initial}</Text>
    </LinearGradient>
  );
}
