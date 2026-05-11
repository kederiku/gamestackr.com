import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Chip } from "../Chip";
import { ChipsSection } from "../ChipsSection";

type GameDetail = components["schemas"]["GameDetail"];

interface TabAboutProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 6;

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

  return (
    <View>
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
                    <Text
                      className="text-text"
                      onPress={() =>
                        router.push({
                          pathname: "/studios/[slug]",
                          params: { slug: c.company.slug ?? "" },
                        })
                      }
                    >
                      {c.company.name}
                    </Text>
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
                    <Text
                      className="text-text"
                      onPress={() =>
                        router.push({
                          pathname: "/studios/[slug]",
                          params: { slug: c.company.slug ?? "" },
                        })
                      }
                    >
                      {c.company.name}
                    </Text>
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
