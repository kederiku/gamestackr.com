import type { Company } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { Image } from "expo-image";
import { Text, View } from "react-native";

interface StudioIndexRowProps {
  studio: Company;
}

/**
 * Contenu de row riche pour l'index /studios — mirror RN de la
 * StudiosIndexListCard web : logo 40×40 (initiale en fallback) + nom +
 * meta-line « Pays · année de création · N jeux » (skip gracieux).
 * Rendu dans le Pressable de TaxonomyIndexScreen (slot renderRowContent).
 */
export function StudioIndexRow({ studio }: StudioIndexRowProps) {
  const metaParts: string[] = [];
  if (studio.country?.name) metaParts.push(studio.country.name);
  if (studio.founded_year) metaParts.push(String(studio.founded_year));
  if (studio.games_count > 0) {
    metaParts.push(`${studio.games_count} ${pluralize(studio.games_count, "jeu", "jeux")}`);
  }

  return (
    <View className="flex-row items-center gap-3">
      <View className="size-10 items-center justify-center overflow-hidden rounded-lg bg-bg-elevated">
        {studio.logo_url ? (
          <Image
            source={{ uri: studio.logo_url }}
            style={{ width: 32, height: 32 }}
            contentFit="contain"
          />
        ) : (
          <Text className="font-semibold text-sm text-text-dim">
            {studio.name.charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-medium text-base text-text">
          {studio.name}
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
