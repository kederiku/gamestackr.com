import type { components } from "@gamestackr/api-types";
import {
  EXTERNAL_LINK_LABELS,
  groupAlternativeNames,
  hasAnyAlternativeName,
  KIND_LABELS,
} from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { ExternalLink } from "lucide-react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { ReportButton } from "@/feedback/ReportButton";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { Chip } from "../Chip";
import { ChipsSection } from "../ChipsSection";
import { EXTERNAL_LINK_ICONS } from "./externalLinks";

type GameDetail = components["schemas"]["GameDetail"];
type PlatformMini = components["schemas"]["PlatformMini"];

interface TabAboutProps {
  game: GameDetail;
}

const TAGS_COLLAPSED_LIMIT = 6;

// Même format que la sidebar méta web (`GameMetaSidebar.DATE_FMT_LONG`) :
// "10 décembre 2020". Hermes embarque Intl — le try/catch du helper couvre
// les dates invalides, pas un manque d'API.
const DATE_FMT_LONG = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Date de sortie la plus ancienne, formatée en toutes lettres. Mirror du
 *  calcul web (ISO se trie lexicographiquement OK). `null` si aucune date
 *  ou date inparsable → la section est omise. */
function earliestReleaseDateLabel(releases: GameDetail["releases"]): string | null {
  const dates = (releases ?? []).map((r) => r.release_date).filter((d): d is string => Boolean(d));
  if (dates.length === 0) return null;
  const earliest = [...dates].sort()[0];
  if (!earliest) return null;
  try {
    return DATE_FMT_LONG.format(new Date(earliest));
  } catch {
    return null;
  }
}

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

/** Onglet "À propos" : date de sortie + taxonomie + plateformes + studios +
 * DLC + liens externes. Mirror du composant web (sections réparties entre
 * `SectionDetails` et `GameMetaSidebar` côté web). */
export function TabAbout({ game }: TabAboutProps) {
  const router = useRouter();
  const colors = useColors();
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

  // Plateformes déduites des releases, dédupliquées par id dans l'ordre
  // d'apparition (mirror de GameMetaSidebar web l.64-74 — l'ordre serveur met
  // souvent les plateformes les plus pertinentes en premier).
  const platforms = useMemo<PlatformMini[]>(() => {
    const seen = new Set<number>();
    const result: PlatformMini[] = [];
    for (const r of game.releases ?? []) {
      if (!r.platform) continue;
      if (seen.has(r.platform.id)) continue;
      seen.add(r.platform.id);
      result.push(r.platform);
    }
    return result;
  }, [game.releases]);

  const fullReleaseDateLabel = useMemo(
    () => earliestReleaseDateLabel(game.releases),
    [game.releases],
  );

  const externalLinks = game.external_links ?? [];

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

      {/* Date de sortie complète (parité GameMetaSidebar web "Première
          sortie") : le hero n'affiche que l'année, la date exacte n'existait
          nulle part sur mobile. */}
      {fullReleaseDateLabel ? (
        <View>
          <Text className="mb-1 text-sm text-text-muted">Première sortie</Text>
          <Text className="font-medium text-base text-text">{fullReleaseDateLabel}</Text>
        </View>
      ) : null}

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
      {/* Plateformes navigables (parité GameMetaSidebar web) : abbreviation en
          libellé court, navigation vers le hub /platforms/<slug>. */}
      <ChipsSection
        title="Plateformes"
        items={platforms.map((p) => ({
          id: p.id,
          slug: p.slug,
          label: p.abbreviation || p.name,
        }))}
        onSelect={(p) =>
          router.push({ pathname: "/platforms/[slug]", params: { slug: p.slug ?? "" } })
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

      {/* Liens externes (Steam / GOG / Wikipédia / site officiel…) — parité
          avec les rows "Liens" de GameMetaSidebar web. Libellés FR partagés
          (EXTERNAL_LINK_LABELS), icônes locales lucide-react-native, ouverture
          dans le navigateur via Linking (pattern de creators/[slug].tsx). */}
      {externalLinks.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-sm text-text-muted">Liens</Text>
          <View className="flex-row flex-wrap gap-2">
            {externalLinks.map((link) => {
              const Icon = EXTERNAL_LINK_ICONS[link.kind];
              const label = EXTERNAL_LINK_LABELS[link.kind];
              return (
                <Pressable
                  key={link.id}
                  accessibilityRole="link"
                  accessibilityLabel={`Ouvrir ${label}`}
                  accessibilityHint="Ouvre le lien dans le navigateur"
                  onPress={() => {
                    tapLight();
                    void Linking.openURL(link.url);
                  }}
                  className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
                >
                  <Icon size={13} color={colors.textMuted} strokeWidth={2} />
                  <Text className="font-medium text-sm text-text" numberOfLines={1}>
                    {label}
                  </Text>
                  <ExternalLink size={11} color={colors.textDim} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
