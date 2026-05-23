import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { ShieldAlert } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SmartImage } from "@/components/SmartImage";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

type GameAgeRating = components["schemas"]["GameAgeRatingNested"];

interface MetaBadgesProps {
  ageRatings: readonly GameAgeRating[];
}

/** Mini-badges des classifications (PEGI, USK, ESRB...) en ligne sous le titre.
 * Mirror du composant web — affiche logo + label court.
 *
 * Chaque badge est tappable et navigue vers `/age-ratings/<slug>` (page hub
 * qui liste tous les jeux de cette classification). Maillage interne SEO
 * (mêmes URLs côté deep link iOS/Android) + UX cohérente avec les chips
 * genres/tags déjà tappables ailleurs. */
export function MetaBadges({ ageRatings }: MetaBadgesProps) {
  const router = useRouter();
  const colors = useColors();
  if (ageRatings.length === 0) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      {ageRatings.map((r) => (
        <Pressable
          key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
          onPress={() => {
            tapLight();
            router.push({
              pathname: "/age-ratings/[slug]",
              params: { slug: r.age_rating.slug ?? "" },
            });
          }}
          className="flex-row items-center gap-1 rounded bg-bg-elevated px-1.5 py-0.5 active:opacity-70"
          accessibilityRole="link"
          accessibilityLabel={`${r.age_rating.organization.code} ${r.age_rating.code}`}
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
        </Pressable>
      ))}
    </View>
  );
}
