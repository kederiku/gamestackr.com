import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { Disc3, LayoutGrid, Rows3, ShieldAlert } from "lucide-react-native";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "@/api/queries";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import { type ReleasesDensity, useDisplayPrefsStore } from "@/prefs/store";
import { CoverLightbox, type LightboxCover } from "../CoverLightbox";
import { EmptyState } from "../EmptyState";
import { SmartImage } from "../SmartImage";
import { ReleaseCard } from "./ReleaseCard";

type GameDetail = components["schemas"]["GameDetail"];
type GameReleaseNested = components["schemas"]["GameReleaseNested"];

interface TabVersionsProps {
  game: GameDetail;
}

/** Seuil d'affichage du toggle densité (parité SectionVersions web) : en
 *  dessous, la valeur du switch ne se justifie pas — on reste en détaillé. */
const DENSITY_TOGGLE_MIN_RELEASES = 5;

/** Plage d'années d'un groupe de releases — format web : année seule si
 *  min === max, sinon « 1998 → 2015 ». `null` si aucune date connue. */
function computeYearRange(items: readonly GameReleaseNested[]): string | null {
  const years = items
    .map((r) => (r.release_date ? new Date(r.release_date).getFullYear() : null))
    .filter((y): y is number => y !== null && !Number.isNaN(y));
  if (years.length === 0) return null;
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? String(min) : `${min} → ${max}`;
}

/** Onglet "Versions" : releases groupées par plateforme + classification
 * détaillée. Mirror du composant web (`SectionVersions` + la partie
 * classification de `SectionDetails`). */
export function TabVersions({ game }: TabVersionsProps) {
  const colors = useColors();
  const releases = game.releases ?? [];
  const groupedByPlatform = useGroupedReleasesByPlatform(releases);
  const { data: allCountries } = api.useCountries();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  // Densité préférée — store prefs persistant (selectors ciblés), partagé
  // avec le web dans l'esprit (clé locale `releasesDensity`).
  const density = useDisplayPrefsStore((s) => s.releasesDensity);
  const setDensity = useDisplayPrefsStore((s) => s.setReleasesDensity);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  return (
    <View>
      {releases.length > 0 ? (
        <View>
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="font-semibold text-text-muted text-xs uppercase tracking-wider">
              Plateformes & sortie
            </Text>
            {/* Toggle densité — visible uniquement si >= 5 releases (parité
                web SectionVersions). */}
            {releases.length >= DENSITY_TOGGLE_MIN_RELEASES ? (
              <View className="flex-row items-center gap-1">
                <DensityToggle current={density} value="comfortable" onChange={setDensity}>
                  <LayoutGrid
                    size={13}
                    color={density === "comfortable" ? colors.text : colors.textDim}
                    strokeWidth={2}
                  />
                  <Text
                    className={`font-medium text-xs ${
                      density === "comfortable" ? "text-text" : "text-text-dim"
                    }`}
                  >
                    Détaillé
                  </Text>
                </DensityToggle>
                <DensityToggle current={density} value="compact" onChange={setDensity}>
                  <Rows3
                    size={13}
                    color={density === "compact" ? colors.text : colors.textDim}
                    strokeWidth={2}
                  />
                  <Text
                    className={`font-medium text-xs ${
                      density === "compact" ? "text-text" : "text-text-dim"
                    }`}
                  >
                    Compact
                  </Text>
                </DensityToggle>
              </View>
            ) : null}
          </View>
          <View className="gap-5">
            {groupedByPlatform.map((group) => {
              const yearRange = computeYearRange(group.items);
              const editionsLabel = `${group.items.length} ${pluralize(
                group.items.length,
                "édition",
              )}`;
              return (
                <View key={group.platform.id}>
                  {/* Header de groupe — format web : ABBR + nom + « · N
                      édition(s) · 1998 → 2015 » (année seule si min === max). */}
                  <View className="mb-2 flex-row flex-wrap items-center gap-2">
                    <View className="rounded bg-bg-elevated px-1.5 py-0.5">
                      <Text className="font-medium text-text text-xs">
                        {group.platform.abbreviation || group.platform.name}
                      </Text>
                    </View>
                    <Text className="text-text-muted text-xs">{group.platform.name}</Text>
                    <Text className="text-text-dim text-xs">
                      · {editionsLabel}
                      {yearRange ? ` · ${yearRange}` : ""}
                    </Text>
                  </View>
                  <View className={density === "compact" ? "gap-1.5" : "gap-2"}>
                    {group.items.map((release) => (
                      <ReleaseCard
                        key={release.id}
                        release={release}
                        gameName={game.name}
                        countriesByCode={countriesByCode}
                        onOpenLightbox={handleOpenLightbox}
                        density={density}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        <EmptyState
          icon={Disc3}
          title="Aucune version référencée"
          description="Les éditions et dates de sortie de ce jeu apparaîtront ici."
        />
      )}

      {game.age_ratings && game.age_ratings.length > 0 ? (
        <View className="mt-7">
          <Text className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Classification détaillée
          </Text>
          <View className="gap-2">
            {game.age_ratings.map((r) => (
              <View
                key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
                className="flex-row items-start gap-3 rounded-xl bg-bg-elevated p-3"
              >
                {r.age_rating.image ? (
                  <SmartImage
                    uri={r.age_rating.image}
                    width={40}
                    height={40}
                    style={{ borderRadius: RADIUS.small }}
                    contentFit="cover"
                  />
                ) : (
                  <View className="size-10 items-center justify-center rounded bg-bg">
                    <ShieldAlert size={20} color={colors.textDim} />
                  </View>
                )}
                <View className="flex-1">
                  <View className="flex-row flex-wrap items-baseline gap-2">
                    <Text className="font-semibold text-sm text-text">{r.age_rating.label}</Text>
                    <Text className="text-text-dim text-xs">
                      {r.age_rating.organization.code} · {r.age_rating.code}
                    </Text>
                  </View>
                  {r.descriptors.length > 0 ? (
                    <Text className="mt-1 text-sm text-text-muted">
                      {r.descriptors.map((d) => d.label).join(", ")}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </View>
  );
}

interface DensityToggleProps {
  current: ReleasesDensity;
  value: ReleasesDensity;
  onChange: (v: ReleasesDensity) => void;
  children: ReactNode;
}

/** Bouton segmenté du toggle densité — pendant mobile du `DensityToggle`
 *  web (aria-pressed → accessibilityState.selected, haptique au tap). */
function DensityToggle({ current, value, onChange, children }: DensityToggleProps) {
  const active = current === value;
  const label = value === "comfortable" ? "Affichage détaillé" : "Affichage compact";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      onPress={() => {
        tapLight();
        onChange(value);
      }}
      className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 ${
        active ? "bg-bg-chip" : ""
      }`}
    >
      {children}
    </Pressable>
  );
}
