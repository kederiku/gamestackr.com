import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS, RELEASE_STATUS_LABELS, STATUS_TEXT_CLASS } from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "@/api/queries";
import { tapLight } from "@/lib/haptics";
import { GameImage } from "./GameImage";

type Game = components["schemas"]["Game"];

interface GameCardListProps {
  game: Game;
}

/** Nombre max de genres affichés sur la meta line (parité web). */
const MAX_GENRES = 3;
/** Nombre max de mini-chips plateformes avant le « +N » (parité web). */
const MAX_PLATFORMS = 5;

/**
 * Carte landscape pour le mode « liste » du Browse mobile — miroir de
 * `apps/web/src/components/browse/GameCardList.tsx`.
 *
 * WHY : alternative au mode grille (`GameCardGrid`) pour scanner plus de méta
 *   sans ouvrir chaque fiche : année, genres, plateformes, catégorie (DLC /
 *   Extension…) et statut (Accès anticipé / Bêta / Annulé…). Différence
 *   tactile assumée vs web : le badge statut est affiché EN PERMANENCE —
 *   il n'y a pas de hover en touch pour le révéler.
 * STRUCTURE :
 *   - Pressable row : cover portrait 72×108 + bloc texte flex-1
 *   - Titre (2 lignes max) + badge statut à droite (gaté par les clés de
 *     `STATUS_TEXT_CLASS` : RELEASED omis volontairement)
 *   - Eyebrow catégorie (CATEGORY_LABELS omet MAIN_GAME)
 *   - Meta line : année + 3 premiers genres (séparateur « · »)
 *   - Plateformes en mini-chips (5 max + « +N »)
 * PERF : memo() (liste infinite scroll) + prefetch de la fiche au pressIn
 *   (même pattern que GameCard).
 */
function GameCardListComponent({ game }: GameCardListProps) {
  const router = useRouter();
  const prefetch = api.usePrefetchGame();

  // Défensif : un jeu sans slug ne peut pas naviguer (slug read-only DRF,
  // toujours présent en lecture — on dégrade proprement si l'invariant casse).
  const slug = game.slug;
  if (!slug) return null;

  const categoryLabel = game.category ? CATEGORY_LABELS[game.category] : undefined;
  // Les clés de STATUS_TEXT_CLASS gatent l'affichage du badge : RELEASED
  // (état par défaut) n'a pas de classe → pas de badge.
  const statusTextClass = game.status ? STATUS_TEXT_CLASS[game.status] : undefined;
  const statusLabel =
    statusTextClass && game.status ? RELEASE_STATUS_LABELS[game.status] : undefined;

  const genres = game.genres ?? [];
  const platforms = game.platforms ?? [];
  // Meta line unique « 2020 · Action · Roguelike » — un seul Text wrappé
  // plutôt qu'une row de Views (le retour à la ligne typo reste naturel).
  const metaLine = [
    game.first_release_year ? String(game.first_release_year) : undefined,
    ...genres.slice(0, MAX_GENRES).map((g) => g.name),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir ${game.name}`}
      accessibilityHint="Affiche la fiche détaillée du jeu"
      onPressIn={() => prefetch(slug)}
      onPress={() => {
        tapLight();
        router.push(`/games/${slug}`);
      }}
      className="flex-row items-center gap-3 rounded-xl border border-bg-divider bg-bg-elevated p-2.5 active:opacity-80"
    >
      <View style={{ width: 72 }}>
        <GameImage
          slug={slug}
          name={game.name}
          assets={game.assets}
          aspectRatio="portrait"
          targetWidth={72}
        />
      </View>
      <View className="min-w-0 flex-1">
        {/* Titre + badge statut sur la même row. Badge TOUJOURS visible
            (pas de hover en touch) — self-start pour rester aligné en haut
            quand le titre passe sur 2 lignes. */}
        <View className="flex-row items-start gap-2">
          <Text numberOfLines={2} className="flex-1 font-semibold text-[15px] text-text">
            {game.name}
          </Text>
          {statusLabel ? (
            <View className="self-start rounded-full bg-bg-chip px-2 py-0.5">
              <Text className={`font-medium text-[10px] ${statusTextClass ?? "text-text-muted"}`}>
                {statusLabel}
              </Text>
            </View>
          ) : null}
        </View>
        {/* Eyebrow catégorie — seulement si ≠ MAIN_GAME. */}
        {categoryLabel ? (
          <Text
            numberOfLines={1}
            className="mt-0.5 font-medium text-[11px] text-text-dim uppercase tracking-wide"
          >
            {categoryLabel}
          </Text>
        ) : null}
        {metaLine ? (
          <Text numberOfLines={1} className="mt-1.5 text-text-muted text-xs">
            {metaLine}
          </Text>
        ) : null}
        {platforms.length > 0 ? (
          <View className="mt-2 flex-row flex-wrap gap-1">
            {platforms.slice(0, MAX_PLATFORMS).map((p, i) => (
              <View
                // biome-ignore lint/suspicious/noArrayIndexKey: platforms est un string[] d'abréviations, pas d'id stable
                key={`${p}-${i}`}
                className="rounded bg-bg-chip px-1.5 py-0.5"
              >
                <Text className="font-medium text-[10px] text-text-muted">{p}</Text>
              </View>
            ))}
            {platforms.length > MAX_PLATFORMS ? (
              <View className="rounded bg-bg-chip px-1.5 py-0.5">
                <Text className="font-medium text-[10px] text-text-dim">
                  +{platforms.length - MAX_PLATFORMS}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export const GameCardList = memo(GameCardListComponent);
