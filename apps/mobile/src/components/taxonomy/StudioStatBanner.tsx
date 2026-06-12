import type { components } from "@gamestackr/api-types";
import { Text, View } from "react-native";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: Pick<CompanyDetail, "games_count" | "developed_count" | "published_count">;
}

/**
 * Stats inline du hub studio — mirror RN du StudioStatBanner web :
 * `[21 JEUX] [18 DÉVELOPPÉS] [3 ÉDITÉS]`. Les zéros sont silencieux, et la
 * section ne se rend pas si toutes les stats sont à 0.
 *
 * Scope pragmatique : « Events » (présent côté web) est omis — le mobile n'a
 * pas de timeline studio, le compteur pointerait vers rien.
 */
export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const stats = [
    { label: "Jeux", count: company.games_count },
    { label: "Développés", count: company.developed_count },
    { label: "Édités", count: company.published_count },
  ].filter((s) => s.count > 0);

  if (stats.length === 0) return null;

  return (
    <View className="flex-row flex-wrap gap-x-8 gap-y-3 border-bg-divider/40 border-t pt-4">
      {stats.map((s) => (
        <View key={s.label}>
          <Text className="font-bold text-text text-xl">{s.count}</Text>
          <Text className="mt-0.5 text-[10px] text-text-dim uppercase tracking-wider">
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
