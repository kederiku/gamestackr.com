import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useCountries } from "@/api/queries";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import { CoverLightbox, type LightboxCover } from "../CoverLightbox";
import { SmartImage } from "../SmartImage";
import { ReleaseCard } from "./ReleaseCard";

type GameDetail = components["schemas"]["GameDetail"];

interface TabVersionsProps {
  game: GameDetail;
}

/** Onglet "Versions" : releases groupées par plateforme + classification
 * détaillée. Mirror du composant web. */
export function TabVersions({ game }: TabVersionsProps) {
  const colors = useColors();
  const releases = game.releases ?? [];
  const groupedByPlatform = useGroupedReleasesByPlatform(releases);
  const { data: allCountries } = useCountries();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  return (
    <View>
      {releases.length > 0 ? (
        <View>
          <Text className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Plateformes & sortie
          </Text>
          <View className="gap-5">
            {groupedByPlatform.map((group) => (
              <View key={group.platform.id}>
                <View className="mb-2 flex-row items-center gap-2">
                  <View className="rounded bg-bg-elevated px-1.5 py-0.5">
                    <Text className="font-medium text-text text-xs">
                      {group.platform.abbreviation || group.platform.name}
                    </Text>
                  </View>
                  <Text className="text-text-muted text-xs">{group.platform.name}</Text>
                </View>
                <View className="gap-2">
                  {group.items.map((release) => (
                    <ReleaseCard
                      key={release.id}
                      release={release}
                      gameName={game.name}
                      countriesByCode={countriesByCode}
                      onOpenLightbox={handleOpenLightbox}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text className="text-sm text-text-muted">Aucune version référencée pour ce jeu.</Text>
      )}

      {game.age_ratings && game.age_ratings.length > 0 ? (
        <View className="mt-7">
          <Text className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Classification détaillée
          </Text>
          <View className="gap-2">
            {game.age_ratings.map((r) => (
              <View
                key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
                className="flex-row items-start gap-3 rounded-xl bg-bg-elevated p-3"
              >
                {r.age_rating.image ? (
                  <SmartImage
                    uri={r.age_rating.image}
                    width={40}
                    height={40}
                    style={{ borderRadius: RADIUS.small }}
                    contentFit="cover"
                  />
                ) : (
                  <View className="size-10 items-center justify-center rounded bg-bg">
                    <ShieldAlert size={20} color={colors.textDim} />
                  </View>
                )}
                <View className="flex-1">
                  <View className="flex-row flex-wrap items-baseline gap-2">
                    <Text className="font-semibold text-sm text-text">{r.age_rating.label}</Text>
                    <Text className="text-text-dim text-xs">
                      {r.age_rating.organization.code} · {r.age_rating.code}
                    </Text>
                  </View>
                  {r.descriptors.length > 0 ? (
                    <Text className="mt-1 text-sm text-text-muted">
                      {r.descriptors.map((d) => d.label).join(", ")}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </View>
  );
}
