/**
 * Résultats de la recherche globale — 4 sections (Jeux, Studios, Créateurs,
 * Franchises).
 *
 * WHY : miroir mobile de `apps/web/src/components/search/GlobalSearchResults.tsx`.
 *   Rend les résultats groupés par entité avec navigation au tap. Pas de
 *   highlighting des termes (`<mark>` n'a pas d'équivalent RN simple) ni de
 *   nav clavier — divergences mobile assumées.
 * STRUCTURE :
 *   - `ResultRow` : ligne générique visuel + nom + meta + chevron
 *   - 4 sections en cascade :
 *     - "Jeux" (icône Gamepad2) — cover GameImage + meta année/catégorie
 *     - "Studios" (icône Library) — InitialBadge violet
 *     - "Créateurs" (icône Film) — InitialBadge rose
 *     - "Franchises" (icône Users) — InitialBadge emerald
 * DEPS :
 *   - Props : `results` (cf. useGlobalSearchData), `onNavigate(kind, slug)`
 *   - `gameCategoryLabel` (@gamestackr/utils) pour la meta des jeux
 *   - `SearchSection` / `InitialBadge` (internals), `GameImage`
 */

import { gameCategoryLabel } from "@gamestackr/utils";
import { ChevronRight, Film, Gamepad2, Library, Users } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { GameImage } from "@/components/GameImage";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { InitialBadge, SearchSection } from "./internals";
import type { SearchEntityKind, SearchResults } from "./useGlobalSearchData";

interface GlobalSearchResultsProps {
  results: SearchResults;
  onNavigate: (kind: SearchEntityKind, slug: string) => void;
}

export function GlobalSearchResults({ results, onNavigate }: GlobalSearchResultsProps) {
  return (
    <View>
      {results.games.length > 0 ? (
        <SearchSection title="Jeux" icon={Gamepad2} count={results.games.length}>
          {results.games.map((game) =>
            game.slug ? (
              <ResultRow
                key={`game-${game.slug}`}
                name={game.name}
                onPress={() => onNavigate("game", game.slug ?? "")}
                visual={
                  // Cover ratio 2:3 — plus grande que les badges initiale
                  // pour une lecture rapide en scannant les résultats.
                  <View style={{ width: 48 }}>
                    <GameImage
                      slug={game.slug}
                      name={game.name}
                      assets={game.assets}
                      preferredType="LIBRARY"
                      aspectRatio="portrait"
                      targetWidth={48}
                    />
                  </View>
                }
                meta={<GameMeta year={game.first_release_year} category={game.category} />}
              />
            ) : null,
          )}
        </SearchSection>
      ) : null}

      {results.companies.length > 0 ? (
        <SearchSection title="Studios" icon={Library} count={results.companies.length}>
          {results.companies.map((c) => (
            <ResultRow
              key={`company-${c.slug}`}
              name={c.name}
              visual={<InitialBadge name={c.name} kind="company" />}
              onPress={() => onNavigate("company", c.slug)}
            />
          ))}
        </SearchSection>
      ) : null}

      {results.creators.length > 0 ? (
        <SearchSection title="Créateurs" icon={Film} count={results.creators.length}>
          {results.creators.map((c) => (
            <ResultRow
              key={`creator-${c.slug}`}
              name={c.name}
              visual={<InitialBadge name={c.name} kind="creator" />}
              onPress={() => onNavigate("creator", c.slug)}
            />
          ))}
        </SearchSection>
      ) : null}

      {results.franchises.length > 0 ? (
        <SearchSection title="Franchises" icon={Users} count={results.franchises.length}>
          {results.franchises.map((f) => (
            <ResultRow
              key={`franchise-${f.slug}`}
              name={f.name}
              visual={<InitialBadge name={f.name} kind="franchise" />}
              onPress={() => onNavigate("franchise", f.slug)}
            />
          ))}
        </SearchSection>
      ) : null}
    </View>
  );
}

interface ResultRowProps {
  name: string;
  visual: ReactNode;
  meta?: ReactNode;
  onPress: () => void;
}

/** Ligne générique d'un résultat : visuel + nom (+ meta) + chevron. */
function ResultRow({ name, visual, meta, onPress }: ResultRowProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir ${name}`}
      onPress={() => {
        tapLight();
        onPress();
      }}
      className="flex-row items-center gap-3 px-4 py-2.5 active:bg-bg-chip/80"
    >
      {visual}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-medium text-sm text-text">
          {name}
        </Text>
        {meta}
      </View>
      <ChevronRight size={14} color={colors.textDim} strokeWidth={2} />
    </Pressable>
  );
}

interface GameMetaProps {
  year?: number | null;
  category?: SearchResults["games"][number]["category"];
}

/** Meta année + libellé catégorie (Jeu / DLC / Extension / …) séparés par un
 *  dot. Skip silencieusement si les 2 sont vides — parité web. */
function GameMeta({ year, category }: GameMetaProps) {
  const categoryLabel = gameCategoryLabel(category);
  if (!year && !categoryLabel) return null;
  return (
    <Text numberOfLines={1} className="mt-0.5 text-text-dim text-xs">
      {year ? String(year) : ""}
      {year && categoryLabel ? " · " : ""}
      {categoryLabel}
    </Text>
  );
}
