import type { Franchise } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { Text, View } from "react-native";
import { InitialBadge } from "@/components/taxonomy/InitialBadge";
import { formatYearRange } from "@/components/taxonomy/taxonomyMeta";

interface FranchiseIndexRowProps {
  franchise: Franchise;
}

/**
 * Contenu de row riche pour l'index /franchises — mirror RN de la
 * FranchisesIndexListCard web : badge initiale gradient 40×40 + nom +
 * meta-line « 1987 → 2024 · N jeux » (skip gracieux). Rendu dans le
 * Pressable de TaxonomyIndexScreen (slot renderRowContent).
 */
export function FranchiseIndexRow({ franchise }: FranchiseIndexRowProps) {
  const metaParts: string[] = [];
  const yearRange = formatYearRange(franchise.first_release_year, franchise.last_release_year);
  if (yearRange) metaParts.push(yearRange);
  if (franchise.games_count > 0) {
    metaParts.push(`${franchise.games_count} ${pluralize(franchise.games_count, "jeu", "jeux")}`);
  }

  return (
    <View className="flex-row items-center gap-3">
      <InitialBadge name={franchise.name} size={40} />
      <View className="flex-1">
        <Text numberOfLines={1} className="font-medium text-base text-text">
          {franchise.name}
        </Text>
        {metaParts.length > 0 ? (
          <Text numberOfLines={1} className="mt-0.5 text-text-dim text-xs">
            {metaParts.join(" · ")}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
