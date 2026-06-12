import type { FavoriteEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { colorFromString } from "@gamestackr/utils";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import { pickAssetSource } from "@/lib/imageVariants";
import { useColors } from "@/lib/useThemeSync";
import { FavoriteButton } from "../FavoriteButton";
import { GradientButton } from "../GradientButton";
import type { HeroGame } from "./useHomeHeroCarousel";

type GameDetail = components["schemas"]["GameDetail"];
type Asset = components["schemas"]["Asset"];

/** Ordre de préférence du visuel de fond — même chaîne que le hero web
 *  (`preferredType="HERO"` + `fallbackTypes=["BANNER","LIBRARY"]`). */
const BACKGROUND_TYPES: Asset["type"][] = ["HERO", "BANNER", "LIBRARY"];

function pickBackgroundAsset(assets: Asset[] | undefined): Asset | undefined {
  for (const type of BACKGROUND_TYPES) {
    const asset = assets?.find((a) => a.type === type);
    if (asset) return asset;
  }
  return undefined;
}

/** Construit le label eyebrow du hero — même heuristique éditoriale que le
 *  web (`HeroContent.buildEyebrow`), pas de champ `editorial_label` côté API. */
function buildEyebrow({
  year,
  developer,
  franchiseName,
}: {
  year?: number;
  developer?: string;
  franchiseName?: string;
}): string {
  const currentYear = new Date().getFullYear();
  if (year && year >= currentYear - 1) return "À l'affiche · Nouveauté";
  if (franchiseName) return `Franchise · ${franchiseName}`;
  if (developer) return `Du studio · ${developer}`;
  return "À l'affiche · Tendance";
}

interface HomeHeroSlideProps {
  game: HeroGame;
  /** Détail du jeu (companies / age_ratings / durée / franchise / description)
   *  — fourni uniquement pour la slide courante, les métas enrichies
   *  apparaissent quand la slide devient active (même stratégie que le web :
   *  un seul `useGame` à la fois, cache TanStack pour les slides revisitées). */
  detail?: GameDetail;
  width: number;
  height: number;
}

/**
 * Slide du hero home — cover plein cadre en fond, gradient de lisibilité,
 * contenu ancré en bas (eyebrow / titre / méta / description / CTAs).
 * Adaptation verticale mobile du `HeroContent` web.
 */
export function HomeHeroSlide({ game, detail, width, height }: HomeHeroSlideProps) {
  const router = useRouter();
  const colors = useColors();

  const asset = pickBackgroundAsset(game.assets);
  const placeholderColors = colorFromString(game.slug);

  // Studio principal = 1ère company DEVELOPER, fallback sur la 1ère company.
  const developer =
    detail?.companies?.find((c) => c.role === "DEVELOPER")?.company.name ??
    detail?.companies?.[0]?.company.name;

  // Durée totale des Let's Play en heures (arrondi) — affichée si > 0.
  const totalSeconds = detail?.total_playlists_duration_seconds ?? null;
  const totalHours = totalSeconds && totalSeconds > 0 ? Math.round(totalSeconds / 3600) : null;

  // Age rating : 1er rating exposé, ex "PEGI 18" (organization.code + code).
  const firstRating = detail?.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : undefined;

  const primaryFranchise = detail?.franchises?.[0];

  const eyebrow = buildEyebrow({
    year: game.first_release_year ?? undefined,
    developer,
    franchiseName: primaryFranchise?.name,
  });

  // Ligne méta — items conditionnels (skip si valeur absente), parité web
  // (HeroMetaLine) : year · studio · durée · age rating.
  const metaParts = [
    game.first_release_year ? String(game.first_release_year) : null,
    developer ?? null,
    totalHours ? `${totalHours}h de Let's Play` : null,
    ageRatingLabel ?? null,
  ].filter((part): part is string => part !== null);

  // Snapshot favori du jeu à l'affiche — même contrat que le web
  // (`HeroContent`) : le serializer liste `Game` correspond directement à la
  // shape `FavoriteEntry["game"]`.
  const favoriteEntry: FavoriteEntry = {
    type: "game",
    targetId: game.id,
    addedAt: "",
    serverId: null,
    game,
    video: null,
  };

  return (
    <View style={{ width, height }} className="overflow-hidden">
      {/* Cover plein cadre en fond. Fallback gradient déterministe dérivé du
          slug (même logique que PlaceholderImage) si aucun asset. */}
      {asset ? (
        <Image
          source={pickAssetSource(asset, width)}
          placeholder={asset.blurhash ? { blurhash: asset.blurhash } : undefined}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          accessibilityLabel={asset.alt_text || game.name}
        />
      ) : (
        <LinearGradient
          colors={[placeholderColors.from, placeholderColors.to]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}

      {/* Gradient de lisibilité theme-aware : transparent → assombrissement →
          bg du body (même construction que GameHero). */}
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.6)", colors.bg]}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "75%" }}
      />

      {/* Contenu ancré en bas — pb-12 laisse la place aux dots du carousel. */}
      <View className="flex-1 justify-end px-4 pb-12">
        <Text className="mb-1.5 font-medium text-text-dim text-xs uppercase tracking-wider">
          {eyebrow}
        </Text>

        <Text className="font-bold text-3xl text-text" numberOfLines={2}>
          {game.name}
        </Text>

        {metaParts.length > 0 ? (
          <Text className="mt-2 text-sm text-text-muted">{metaParts.join(" · ")}</Text>
        ) : null}

        {/* Description courte depuis GameDetail — clamp 3 lignes, skip si
            absente (dégradation propre tant que le détail n'est pas chargé). */}
        {detail?.description ? (
          <Text className="mt-2 text-sm text-text-muted leading-5" numberOfLines={3}>
            {detail.description}
          </Text>
        ) : null}

        <View className="mt-4 flex-row items-center gap-3">
          <View className="flex-1">
            <GradientButton label="Découvrir" onPress={() => router.push(`/games/${game.slug}`)} />
          </View>
          {/* Favori jeu — anonyme → sauvegarde locale, migrée au login. */}
          <FavoriteButton entry={favoriteEntry} variant="icon" />
        </View>
      </View>
    </View>
  );
}
