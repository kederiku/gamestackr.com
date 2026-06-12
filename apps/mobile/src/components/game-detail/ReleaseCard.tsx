import { countryFlagEmoji } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { RELEASE_STATUS_LABELS } from "@gamestackr/utils";
import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";
import { RADIUS } from "@/lib/theme";
import { useColors, useShadow } from "@/lib/useThemeSync";
import type { ReleasesDensity } from "@/prefs/store";
import type { LightboxCover } from "../CoverLightbox";
import { SmartImage } from "../SmartImage";

type GameRelease = components["schemas"]["GameReleaseNested"];
type Country = components["schemas"]["Country"];

const COVER_W = 96;
const COVER_H = 136;
// Variante compacte (mirror web ReleaseCard "compact" : h-16 w-12 = 64×48) —
// scan rapide pour les jeux à 20+ releases.
const COVER_W_COMPACT = 48;
const COVER_H_COMPACT = 64;

interface ReleaseCardProps {
  release: GameRelease;
  /** Nom du jeu — utilisé uniquement pour les labels d'accessibilité (la card
   *  affiche l'édition à la place, le nom du jeu étant déjà connu sur la fiche). */
  gameName: string;
  countriesByCode: Map<string, Country>;
  /** Click sur la cover ouvre le lightbox sur toutes les covers de la release
   *  (front + back + slipcase + disc, dans cet ordre). */
  onOpenLightbox: (covers: LightboxCover[], initialIndex: number) => void;
  /** Densité d'affichage (parité web). "comfortable" (défaut) : cover 96×136 +
   *  EAN visible. "compact" : cover 48×64, layout serré, EAN caché. */
  density?: ReleasesDensity;
}

export function ReleaseCard({
  release,
  gameName,
  countriesByCode,
  onOpenLightbox,
  density = "comfortable",
}: ReleaseCardProps) {
  const colors = useColors();
  const coverShadow = useShadow("card");

  const front = release.covers?.find((c) => c.type === "COVER_FRONT");
  const others = release.covers?.filter((c) => c.type !== "COVER_FRONT") ?? [];
  const allCovers: LightboxCover[] = [
    ...(front ? [{ url: front.image as string, type: front.type ?? "", alt: front.alt_text }] : []),
    ...others.map((c) => ({ url: c.image as string, type: c.type ?? "", alt: c.alt_text })),
  ];

  // L'édition n'est affichée que si non-standard (vide = édition standard).
  const editionLabel = release.edition?.trim() || null;
  const year = release.release_date ? new Date(release.release_date).getFullYear() : null;
  const isCompact = density === "compact";
  const coverW = isCompact ? COVER_W_COMPACT : COVER_W;
  const coverH = isCompact ? COVER_H_COMPACT : COVER_H;

  return (
    <View
      className="rounded-xl"
      style={{
        backgroundColor: colors.bgElevated,
        borderWidth: 1,
        borderColor: colors.bgDivider,
      }}
    >
      <View
        className={isCompact ? "flex-row items-center gap-3 p-2" : "flex-row items-start gap-4 p-4"}
      >
        {/* Cover thumb : seul élément cliquable, ouvre le lightbox sur toutes
         * les covers de cette release. */}
        <Pressable
          onPress={() => {
            if (allCovers.length > 0) onOpenLightbox(allCovers, 0);
          }}
          disabled={allCovers.length === 0}
          style={{
            width: coverW,
            height: coverH,
            borderRadius: RADIUS.button,
            overflow: "hidden",
            backgroundColor: colors.bg,
            // Ombre theme-aware via useShadow("card") : alpha doux en light
            // mode (0.1, ombre subtile sur bg blanc) et plus opaque en dark
            // (0.5, visible sur fond #0a0a0a).
            ...coverShadow,
          }}
          accessibilityLabel={
            front?.image ? `Voir la jaquette ${gameName} en grand` : "Aucune jaquette disponible"
          }
        >
          {front?.image ? (
            <Image
              source={{ uri: front.image }}
              style={{ width: coverW, height: coverH }}
              contentFit="cover"
            />
          ) : null}
        </Pressable>

        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text
              className={`flex-1 font-medium text-text ${isCompact ? "text-sm" : "text-base"}`}
              numberOfLines={1}
            >
              {editionLabel ?? "Édition standard"}
            </Text>
            {release.status && release.status !== "RELEASED" ? (
              <View className="rounded bg-bg px-1.5 py-0.5">
                <Text className="text-text-dim text-xs">
                  {RELEASE_STATUS_LABELS[release.status] ?? release.status}
                </Text>
              </View>
            ) : null}
          </View>

          <View
            className={`flex-row flex-wrap items-center gap-x-2 gap-y-1 ${
              isCompact ? "mt-0.5" : "mt-2"
            }`}
          >
            <Text className={`text-text-muted ${isCompact ? "text-xs" : "text-sm"}`}>
              {year ?? "TBA"}
            </Text>
            {!release.is_worldwide ? (
              <>
                <Text className={`text-text-dim ${isCompact ? "text-xs" : "text-sm"}`}>·</Text>
                <GeoBadge release={release} countriesByCode={countriesByCode} />
              </>
            ) : null}
          </View>

          {/* EAN : mode confortable uniquement (parité web — le compact vise
              le scan rapide, le code-barres n'y apporte rien). */}
          {!isCompact && release.barcode ? (
            <Text className="mt-2 font-mono text-text-dim text-xs tracking-wide" numberOfLines={1}>
              EAN {release.barcode}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

interface GeoBadgeProps {
  release: GameRelease;
  countriesByCode: Map<string, Country>;
}

function GeoBadge({ release, countriesByCode }: GeoBadgeProps) {
  // Worldwide : pas d'affichage — implicite, le caller filtre déjà sur
  // !release.is_worldwide avant de rendre.
  if (release.is_worldwide) return null;

  if (release.matching_group?.flag) {
    return (
      <View className="flex-row items-center gap-1.5">
        <SmartImage
          uri={release.matching_group.flag}
          width={14}
          height={10}
          style={{ borderRadius: RADIUS.micro }}
          contentFit="cover"
          accessibilityLabel={release.matching_group.name}
        />
        <Text className="text-sm text-text-muted">{release.matching_group.name}</Text>
      </View>
    );
  }
  // Drapeaux pays individuels. Si l'image Country.flag n'est pas uploadée,
  // fallback sur l'emoji Unicode → toujours visuel, jamais de texte brut.
  const codes = release.countries ?? [];
  return (
    <View className="flex-row flex-wrap items-center gap-1">
      {codes.map((code) => {
        const country = countriesByCode.get(code);
        return country?.flag ? (
          <SmartImage
            key={code}
            uri={country.flag}
            width={14}
            height={10}
            style={{ borderRadius: RADIUS.micro }}
            contentFit="cover"
            accessibilityLabel={country.name}
          />
        ) : (
          <Text
            key={code}
            accessibilityLabel={country?.name ?? code}
            className="text-base"
            style={{ lineHeight: 16 }}
          >
            {countryFlagEmoji(code)}
          </Text>
        );
      })}
    </View>
  );
}
