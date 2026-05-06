import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Chip } from "./Chip";
import { ChipsSection } from "./ChipsSection";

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

  const allTags = (game.tags ?? []).map((t) => ({ id: t.id, label: t.name }));
  const visibleTags = tagsExpanded ? allTags : allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const hiddenTagsCount = allTags.length - visibleTags.length;

  return (
    <View>
      <ChipsSection
        title="Genres"
        items={(game.genres ?? []).map((g) => ({ id: g.id, label: g.name }))}
        onSelect={(g) => router.push({ pathname: "/browse", params: { genre: g.id } })}
      />
      <ChipsSection
        title="Franchise"
        items={(game.franchises ?? []).map((f) => ({ id: f.id, label: f.name }))}
        onSelect={(f) => router.push({ pathname: "/browse", params: { franchise: f.id } })}
      />
      {allTags.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">Tags</Text>
          <View className="flex-row flex-wrap gap-2">
            {visibleTags.map((t) => (
              <Chip
                key={t.id}
                label={t.label}
                onPress={() => router.push({ pathname: "/browse", params: { tag: t.id } })}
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
                        router.push({ pathname: "/browse", params: { company: c.company.id } })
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
                        router.push({ pathname: "/browse", params: { company: c.company.id } })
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
