import { type Href, useRouter } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface RowHeaderProps {
  title: string;
  /** Compteur affiché à droite du header (`games.length`). Rendu `""` si 0
   *  (pendant le loading on n'affiche pas un faux « 0 »). */
  count?: number;
  /** Chemin du hub canonique (ex: `/genres/rpg`). Rend le titre cliquable
   *  (parité web : titre + flèche ↗ vers la page hub). Absent → titre
   *  statique (ex: row Tendances, pas de hub dédié). */
  to?: Href;
  /** Eyebrow au-dessus du titre (« Creator », « Tendances »...). Peut être un
   *  node pour embarquer une icône. */
  eyebrow?: ReactNode;
}

/**
 * Header de row de la home — titre (cliquable vers le hub si `to`), eyebrow
 * optionnel et compteur à droite. Mutualisé entre les rangs tag/genre/
 * franchise (HomeRow), creator (CreatorRow) et Tendances (TrendingRow).
 */
export function RowHeader({ title, count, to, eyebrow }: RowHeaderProps) {
  const router = useRouter();
  const colors = useColors();

  return (
    <View className="mb-3 px-4">
      {eyebrow ? (
        <View className="mb-1 flex-row items-center gap-1">
          {typeof eyebrow === "string" ? (
            <Text
              className="font-semibold text-[10px] uppercase tracking-widest"
              style={{ color: colors.accentTo }}
            >
              {eyebrow}
            </Text>
          ) : (
            eyebrow
          )}
        </View>
      ) : null}
      <View className="flex-row items-baseline justify-between">
        {to ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Voir tout : ${title}`}
            accessibilityHint="Ouvre la page complète de cette catégorie"
            onPress={() => {
              tapLight();
              router.push(to);
            }}
            hitSlop={8}
            className="flex-row items-center gap-1.5 active:opacity-70"
          >
            <Text className="font-bold text-lg text-text">{title}</Text>
            {/* Flèche ↗ : signale que le titre navigue vers le hub (parité web). */}
            <ArrowUpRight size={16} color={colors.textMuted} strokeWidth={2.25} />
          </Pressable>
        ) : (
          <Text className="font-bold text-lg text-text">{title}</Text>
        )}
        <Text className="font-medium text-text-dim text-xs">{count || ""}</Text>
      </View>
    </View>
  );
}
