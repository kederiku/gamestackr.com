import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react-native";
import { Text, View } from "react-native";
import { SmartImage } from "@/components/SmartImage";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

type GameAgeRating = components["schemas"]["GameAgeRatingNested"];

interface MetaBadgesProps {
  ageRatings: readonly GameAgeRating[];
}

/** Mini-badges des classifications (PEGI, USK, ESRB...) en ligne sous le titre.
 * Mirror du composant web — affiche logo + label court. */
export function MetaBadges({ ageRatings }: MetaBadgesProps) {
  const colors = useColors();
  if (ageRatings.length === 0) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      {ageRatings.map((r) => (
        <View
          key={`${r.age_rating.organization}-${r.age_rating.code}`}
          className="flex-row items-center gap-1 rounded bg-bg-elevated px-1.5 py-0.5"
        >
          {r.age_rating.image ? (
            <SmartImage
              uri={r.age_rating.image}
              width={14}
              height={14}
              style={{ borderRadius: RADIUS.micro }}
              contentFit="cover"
            />
          ) : (
            <ShieldAlert size={11} color={colors.textDim} />
          )}
          <Text className="font-medium text-text-muted text-xs">{r.age_rating.label}</Text>
        </View>
      ))}
    </View>
  );
}
