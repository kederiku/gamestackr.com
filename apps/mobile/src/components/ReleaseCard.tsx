import type { components } from "@gamestackr/api-types";
import { COVER_TYPE_LABELS, RELEASE_STATUS_LABELS } from "@gamestackr/constants";
import { Image } from "expo-image";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import type { LightboxCover } from "./CoverLightbox";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Country = components["schemas"]["Country"];

interface ReleaseCardProps {
  release: GameRelease;
  /** Nom du jeu — affiché en titre principal de la card. */
  gameName: string;
  countriesByCode: Map<string, Country>;
  onOpenLightbox: (covers: LightboxCover[], initialIndex: number) => void;
}

export function ReleaseCard({
  release,
  gameName,
  countriesByCode,
  onOpenLightbox,
}: ReleaseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const colors = useColors();

  // Animation rotation chevron
  const rotation = useSharedValue(0);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const front = release.covers?.find((c) => c.type === "COVER_FRONT");
  const others = release.covers?.filter((c) => c.type !== "COVER_FRONT") ?? [];
  const allCovers: LightboxCover[] = [
    ...(front ? [{ url: front.image as string, type: front.type ?? "", alt: front.alt_text }] : []),
    ...others.map((c) => ({ url: c.image as string, type: c.type ?? "", alt: c.alt_text })),
  ];

  // L'édition n'est affichée que si non-standard (vide = édition standard).
  const editionLabel = release.edition?.trim() || null;
  const year = release.release_date ? new Date(release.release_date).getFullYear() : null;
  const formattedDate = release.release_date
    ? new Date(release.release_date).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Date inconnue";

  const toggleExpanded = () => {
    tapLight();
    rotation.value = withTiming(expanded ? 0 : 180, { duration: 180 });
    setExpanded((v) => !v);
  };

  const handleShareBarcode = async () => {
    if (!release.barcode) return;
    tapLight();
    // Bottom sheet natif iOS/Android : permet de copier ou partager le code-barre.
    // Évite d'ajouter expo-clipboard pour un cas marginal.
    await Share.share({ message: release.barcode });
  };

  return (
    <View className="overflow-hidden rounded-xl bg-bg-elevated">
      {/* 2 zones cliquables distinctes (pas de Pressable-in-Pressable, mal supporté
       * par RN) : la cover ouvre le lightbox, le reste toggle l'expansion. */}
      <View className="flex-row items-stretch gap-3 p-3">
        {/* Front cover thumbnail — clic = ouvre lightbox */}
        <Pressable
          onPress={() => {
            if (allCovers.length > 0) onOpenLightbox(allCovers, 0);
          }}
          disabled={allCovers.length === 0}
          style={{
            width: 80,
            height: 112,
            borderRadius: 6,
            overflow: "hidden",
            backgroundColor: colors.bg,
          }}
          accessibilityLabel={
            front?.image ? `Voir la jaquette ${gameName} en grand` : "Aucune jaquette disponible"
          }
        >
          {front?.image ? (
            <Image
              source={{ uri: front.image }}
              style={{ width: 80, height: 112 }}
              contentFit="cover"
            />
          ) : null}
        </Pressable>

        {/* Zone meta + chevron — clic = toggle expansion */}
        <Pressable
          onPress={toggleExpanded}
          className="flex-1 flex-row items-center gap-2"
          accessibilityRole="button"
          accessibilityState={{ expanded }}
        >
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 font-semibold text-text" numberOfLines={1}>
                {gameName}
              </Text>
              {release.status && release.status !== "RELEASED" ? (
                <View className="rounded bg-bg px-1.5 py-0.5">
                  <Text className="text-text-dim text-xs">
                    {RELEASE_STATUS_LABELS[release.status] ?? release.status}
                  </Text>
                </View>
              ) : null}
            </View>

            {editionLabel ? (
              <Text className="mt-0.5 text-sm text-text-muted" numberOfLines={1}>
                {editionLabel}
              </Text>
            ) : null}

            <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
              <Text className="text-text-muted text-xs">{year ?? "TBA"}</Text>
              <Text className="text-text-muted text-xs">·</Text>
              <GeoBadge release={release} countriesByCode={countriesByCode} />
            </View>

            {release.barcode ? (
              <Text className="mt-1 font-mono text-text-dim text-xs" numberOfLines={1}>
                EAN {release.barcode}
              </Text>
            ) : null}
          </View>

          <Animated.View style={chevronStyle}>
            <ChevronDown size={18} color={colors.textDim} />
          </Animated.View>
        </Pressable>
      </View>

      {expanded ? (
        <View className="gap-3 border-bg border-t px-3 pt-3 pb-3">
          {allCovers.length > 0 ? (
            <View>
              <Text className="mb-2 font-medium text-text-muted text-xs uppercase tracking-wider">
                Jaquettes ({allCovers.length})
              </Text>
              <View className="flex-row gap-2">
                {allCovers.map((c, i) => (
                  <Pressable
                    key={c.url}
                    onPress={() => onOpenLightbox(allCovers, i)}
                    style={{
                      width: 64,
                      height: 96,
                      borderRadius: 6,
                      overflow: "hidden",
                      backgroundColor: colors.bg,
                    }}
                    accessibilityLabel={`${COVER_TYPE_LABELS[c.type] ?? c.type} (toucher pour zoomer)`}
                  >
                    <Image
                      source={{ uri: c.url }}
                      style={{ width: 64, height: 96 }}
                      contentFit="cover"
                    />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View>
            <Text className="text-text-muted text-xs uppercase tracking-wider">Date de sortie</Text>
            <Text className="mt-0.5 text-text">{formattedDate}</Text>
          </View>

          {release.barcode ? (
            <View>
              <Text className="text-text-muted text-xs uppercase tracking-wider">Code-barre</Text>
              <Pressable
                onPress={handleShareBarcode}
                className="mt-0.5 self-start rounded bg-bg px-2 py-1"
                accessibilityLabel="Partager le code-barre"
              >
                <Text selectable className="font-mono text-text text-xs">
                  {release.barcode}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

interface GeoBadgeProps {
  release: GameRelease;
  countriesByCode: Map<string, Country>;
}

function GeoBadge({ release, countriesByCode }: GeoBadgeProps) {
  if (release.is_worldwide) {
    return (
      <View className="flex-row items-center gap-1">
        <Text className="text-xs">🌍</Text>
        <Text className="text-text-muted text-xs">Mondial</Text>
      </View>
    );
  }
  if (release.matching_group?.flag) {
    return (
      <View className="flex-row items-center gap-1">
        <Image
          source={{ uri: release.matching_group.flag }}
          style={{ width: 14, height: 10, borderRadius: 1 }}
          contentFit="cover"
        />
        <Text className="text-text-muted text-xs">{release.matching_group.name}</Text>
      </View>
    );
  }
  const codes = release.countries ?? [];
  return (
    <View className="flex-row flex-wrap items-center gap-0.5">
      {codes.map((code) => {
        const country = countriesByCode.get(code);
        return country?.flag ? (
          <Image
            key={code}
            source={{ uri: country.flag }}
            style={{ width: 14, height: 10, borderRadius: 1 }}
            contentFit="cover"
          />
        ) : (
          <Text key={code} className="text-text-dim text-xs">
            {code}
          </Text>
        );
      })}
    </View>
  );
}
