import type { components } from "@gamestackr/api-types";
import { groupAlternativeNames, hasAnyAlternativeName, KIND_LABELS } from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { memo, useCallback, useState } from "react";
import { Text, View } from "react-native";
import { ReportButton } from "@/feedback/ReportButton";
import { Chip } from "../Chip";
import { ChipsSection } from "../ChipsSection";

type GameDetail = components["schemas"]["GameDetail"];

interface TabAboutProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 6;

/** Lien inline vers la page d'un studio. Extrait + memoized pour éviter
 * la recréation de la closure `onPress` à chaque render parent (un re-render
 * du parent recréait sinon une closure par developer/publisher). */
const CompanyLink = memo(function CompanyLink({ slug, name }: { slug: string; name: string }) {
  const router = useRouter();
  const onPress = useCallback(() => {
    router.push({ pathname: "/studios/[slug]", params: { slug } });
  }, [router, slug]);
  return (
    <Text
      className="text-text"
      accessibilityRole="link"
      accessibilityLabel={`Voir le studio ${name}`}
      onPress={onPress}
    >
      {name}
    </Text>
  );
});

/** Onglet "À propos" : taxonomie + studios + DLC. Mirror du composant web. */
export function TabAbout({ game }: TabAboutProps) {
  const router = useRouter();
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

  // Slug embarqué pour router vers les hub pages `/<taxonomy>/<slug>` au
  // lieu de `/browse?<filter>=<id>` — page canonique avec H1/description
  // dédiés (parité avec le web).
  const allTags = (game.tags ?? []).map((t) => ({ id: t.id, slug: t.slug, label: t.name }));
  const visibleTags = tagsExpanded ? allTags : allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const hiddenTagsCount = allTags.length - visibleTags.length;

  const groupedAltNames = groupAlternativeNames(game.alternative_names);
  const showAltNamesSection = hasAnyAlternativeName(groupedAltNames);

  return (
    <View>
      {/* Signalement — en haut de l'onglet, visible sans scroll. Action
          secondaire (style discret) mais placée en tête pour découvrabilité
          immédiate (objectif produit). L'utilisateur n'a pas à scroller
          jusqu'en bas après avoir lu les infos potentiellement incorrectes. */}
      <View className="mb-4">
        <ReportButton target={{ kind: "game", id: game.id, label: game.name }} />
      </View>
      <ChipsSection
        title="Genres"
        items={(game.genres ?? []).map((g) => ({ id: g.id, slug: g.slug, label: g.name }))}
        onSelect={(g) =>
          router.push({ pathname: "/genres/[slug]", params: { slug: g.slug ?? "" } })
        }
      />
      <ChipsSection
        title="Franchise"
        items={(game.franchises ?? []).map((f) => ({ id: f.id, slug: f.slug, label: f.name }))}
        onSelect={(f) =>
          router.push({ pathname: "/franchises/[slug]", params: { slug: f.slug ?? "" } })
        }
      />
      {allTags.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">Tags</Text>
          <View className="flex-row flex-wrap gap-2">
            {visibleTags.map((t) => (
              <Chip
                key={t.id}
                label={t.label}
                onPress={() =>
                  router.push({ pathname: "/tags/[slug]", params: { slug: t.slug ?? "" } })
                }
              />
            ))}
            {hiddenTagsCount > 0 ? (
              <Chip label={`+${hiddenTagsCount} autres`} onPress={() => setTagsExpanded(true)} />
            ) : tagsExpanded && allTags.length > TAGS_COLLAPSED_LIMIT ? (
              <Chip label="Réduire" onPress={() => setTagsExpanded(false)} />
            ) : null}
          </View>
        </View>
      ) : null}

      {developers.length > 0 || publishers.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">Studio & éditeur</Text>
          <Text className="text-sm text-text-muted">
            {developers.length > 0 ? (
              <>
                Développé par{" "}
                {developers.map((c, i) => (
                  <Text key={c.company.id}>
                    {i > 0 ? ", " : null}
                    <CompanyLink slug={c.company.slug ?? ""} name={c.company.name} />
                  </Text>
                ))}
              </>
            ) : null}
            {developers.length > 0 && publishers.length > 0 ? " · " : null}
            {publishers.length > 0 ? (
              <>
                Édité par{" "}
                {publishers.map((c, i) => (
                  <Text key={c.company.id}>
                    {i > 0 ? ", " : null}
                    <CompanyLink slug={c.company.slug ?? ""} name={c.company.name} />
                  </Text>
                ))}
              </>
            ) : null}
          </Text>
        </View>
      ) : null}

      {game.part_of_collections && game.part_of_collections.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">Aussi disponible dans</Text>
          <View className="flex-row flex-wrap gap-2">
            {game.part_of_collections.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                onPress={() =>
                  router.push({ pathname: "/games/[slug]", params: { slug: c.slug ?? "" } })
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      {showAltNamesSection ? (
        <View className="mt-5">
          <Text className="mb-3 text-sm text-text-muted">Aussi connu sous</Text>

          {/* --- Acronymes : pills compactes inline --- */}
          {groupedAltNames.aliases.length > 0 ? (
            <View className="mb-4">
              <Text className="mb-1.5 text-text-dim text-xs">Acronymes</Text>
              <View className="flex-row flex-wrap gap-1.5">
                {groupedAltNames.aliases.map((alt) => (
                  <View
                    key={`${alt.kind}-${alt.language}-${alt.name}`}
                    className="rounded-full bg-bg-elevated px-2.5 py-0.5"
                  >
                    <Text className="font-medium font-mono text-text text-xs">{alt.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* --- Localizations : lignes pleines avec guillemets typo --- */}
          {groupedAltNames.localizations.length > 0 ? (
            <View className="mb-4">
              <Text className="mb-1.5 text-text-dim text-xs">Dans d'autres langues</Text>
              <View className="gap-2">
                {groupedAltNames.localizations.map((alt) => (
                  <View key={`${alt.kind}-${alt.language}-${alt.name}`}>
                    <View className="flex-row flex-wrap items-baseline gap-x-2">
                      <Text className="font-medium text-sm text-text">« {alt.name} »</Text>
                      <Text className="text-text-dim text-xs">
                        {KIND_LABELS[alt.kind].toLowerCase()}
                        {alt.language ? ` · ${alt.language}` : ""}
                      </Text>
                    </View>
                    {alt.comment ? (
                      <Text className="text-text-dim text-xs italic">{alt.comment}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          {/* --- Historical : section dédiée --- */}
          {groupedAltNames.historical.length > 0 ? (
            <View className="mb-4">
              <Text className="mb-1.5 text-text-dim text-xs">Anciennement</Text>
              <View className="gap-1.5">
                {groupedAltNames.historical.map((alt) => (
                  <View key={`${alt.kind}-${alt.language}-${alt.name}`}>
                    <Text className="font-medium text-sm text-text">« {alt.name} »</Text>
                    {alt.comment ? (
                      <Text className="text-text-dim text-xs italic">— {alt.comment}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* --- Others : autres noms alternatifs --- */}
          {groupedAltNames.others.length > 0 ? (
            <View>
              <Text className="mb-1.5 text-text-dim text-xs">Autres variantes</Text>
              <View className="gap-1.5">
                {groupedAltNames.others.map((alt) => (
                  <View key={`${alt.kind}-${alt.language}-${alt.name}`}>
                    <Text className="font-medium text-sm text-text">« {alt.name} »</Text>
                    {alt.comment ? (
                      <Text className="text-text-dim text-xs italic">— {alt.comment}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
      {game.children && game.children.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">DLC & extensions</Text>
          <View className="flex-row flex-wrap gap-2">
            {game.children.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                onPress={() =>
                  router.push({ pathname: "/games/[slug]", params: { slug: c.slug ?? "" } })
                }
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
