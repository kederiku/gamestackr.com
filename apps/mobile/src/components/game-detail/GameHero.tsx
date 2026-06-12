import { type FavoriteEntry, requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { CATEGORY_EYEBROW_LABELS_FR, gameParentLabel, getOriginalName } from "@gamestackr/utils";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";
import { FavoriteButton } from "../FavoriteButton";
import { GameImage } from "../GameImage";
import { MetaBadges } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];

interface GameHeroProps {
  game: GameDetail;
}

const DESCRIPTION_LINES = 3;

/** Hero compact + titre + ligne meta + description tronquée (3 lignes par
 * défaut, "Voir plus" déplie en place). Mirror du composant web. */
export function GameHero({ game }: GameHeroProps) {
  const router = useRouter();
  const colors = useColors();
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const primaryStudio = developers[0]?.company.name;

  const originalName = getOriginalName(game.alternative_names, game.name);

  const parentLabel = gameParentLabel(game.category, game.parent_game?.name);

  // Eyebrow line — même choix éditorial que le web (GameHero web) :
  // - Franchise présente → "Franchise · {Nom}"
  // - Sinon catégorie → "Jeu vidéo" / "Extension" / "Remake" / "Compilation".
  // Avant, seul le parent label existait : une compilation/remake sans
  // parent_game perdait tout libellé de catégorie.
  const primaryFranchise = game.franchises?.[0];
  const eyebrowLabel = primaryFranchise
    ? `Franchise · ${primaryFranchise.name}`
    : (CATEGORY_EYEBROW_LABELS_FR[game.category ?? "MAIN_GAME"] ?? "Jeu vidéo");

  const favoriteEntry = toFavoriteEntry(game);

  return (
    <>
      <View className="relative">
        <GameImage
          slug={requireSlug(game)}
          name={game.name}
          assets={game.assets}
          preferredType="HERO"
          aspectRatio="landscape"
          className="rounded-none"
        />
        {/* Gradient theme-aware : la couleur finale matche le bg du body
            (dark = #0a0a0a quasi-imperceptible, light = #ffffff transition
            vers blanc). La couleur intermédiaire reste rgba(0,0,0,0.7) pour
            assombrir le bas de l'image dans les deux thèmes. */}
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.7)", colors.bg]}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "60%" }}
        />
      </View>

      <View className="px-4 pt-5">
        {/* Eyebrow franchise/catégorie + parent label (DLC de X / Remake de X)
            sur la même ligne — mirror du hero web. */}
        <View className="mb-1.5 flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <Text className="font-medium text-text-dim text-xs uppercase tracking-wider">
            {eyebrowLabel}
          </Text>
          {parentLabel && game.parent_game ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={parentLabel}
              onPress={() =>
                router.push({
                  pathname: "/games/[slug]",
                  params: { slug: game.parent_game?.slug ?? "" },
                })
              }
              className="flex-row items-center gap-1"
            >
              <ChevronLeft size={14} color={colors.accentFrom} />
              <Text className="text-accent-from text-sm">{parentLabel}</Text>
            </Pressable>
          ) : null}
        </View>

        <View className="flex-row items-start gap-3">
          <Text className="flex-1 font-bold text-3xl text-text">{game.name}</Text>
          {/* Favori jeu — icône seule (le titre prend le reste de la largeur).
              Anonyme → sauvegarde locale, migrée au login (cf. FavoriteButton). */}
          <View className="pt-1">
            <FavoriteButton entry={favoriteEntry} variant="icon" />
          </View>
        </View>
        {originalName ? (
          <Text className="mt-1 text-sm text-text-muted italic">
            aka <Text className="not-italic">{originalName.name}</Text>
          </Text>
        ) : null}

        <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1.5">
          {game.first_release_year ? (
            <Text className="text-sm text-text-muted">{game.first_release_year}</Text>
          ) : null}
          {primaryStudio ? <Text className="text-sm text-text-muted">{primaryStudio}</Text> : null}
          <MetaBadges ageRatings={game.age_ratings ?? []} />
        </View>

        {game.description ? (
          <View className="mt-3">
            <Text
              className="text-base text-text-muted leading-6"
              numberOfLines={descriptionExpanded ? undefined : DESCRIPTION_LINES}
            >
              {game.description}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                descriptionExpanded ? "Replier la description" : "Voir la description complète"
              }
              accessibilityState={{ expanded: descriptionExpanded }}
              onPress={() => setDescriptionExpanded((v) => !v)}
              className="mt-1"
            >
              <Text className="text-accent-from text-sm">
                {descriptionExpanded ? "Voir moins" : "Voir plus"}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </>
  );
}

/**
 * Snapshot `FavoriteEntry` complet depuis le `GameDetail` — porte la donnée
 * de rendu pour la persistance locale anonyme. Même construction que le web
 * (`HeroPrimaryCTA.toFavoriteEntry`) : le serializer liste (`Game`) expose
 * `platforms: string[]` et `primary_age_rating` que le détail n'a pas — on
 * dérive les plateformes des releases (mêmes noms) et on laisse l'age rating
 * à null (la card favoris ne rend ni l'un ni l'autre).
 */
function toFavoriteEntry(game: GameDetail): FavoriteEntry {
  const platforms = [
    ...new Set((game.releases ?? []).map((release) => release.platform?.name).filter(Boolean)),
  ] as string[];
  return {
    type: "game",
    targetId: game.id,
    addedAt: "",
    serverId: null,
    game: {
      id: game.id,
      name: game.name,
      slug: game.slug,
      category: game.category,
      status: game.status,
      first_release_year: game.first_release_year,
      genres: game.genres,
      assets: game.assets,
      platforms,
      primary_age_rating: null,
      created_at: game.created_at,
      updated_at: game.updated_at,
    },
    video: null,
  };
}
