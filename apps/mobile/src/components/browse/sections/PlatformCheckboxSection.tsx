import type { Platform } from "@gamestackr/api-client";
import { useMemo } from "react";
import { Text, View } from "react-native";
import { usePlatforms } from "@/api/queries";
import { useColors } from "@/lib/useThemeSync";
import { CheckboxRow } from "../CheckboxRow";
import { FilterSection } from "../FilterSection";

interface PlatformCheckboxSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

interface PlatformGroup {
  key: string;
  label: string;
  items: Platform[];
}

const OTHER_KEY = "other";
const OTHER_LABEL = "Autre";

/** Liste à checkbox de plateformes, groupée par constructeur, triée par
 *  release_year DESC dans chaque groupe. Parité avec la version web :
 *  groupes alphabétiques, "Autre" en dernier. */
export function PlatformCheckboxSection({ selectedIds, onToggle }: PlatformCheckboxSectionProps) {
  const { data: platforms } = usePlatforms();
  const colors = useColors();
  const groups = useMemo<PlatformGroup[]>(() => groupPlatforms(platforms ?? []), [platforms]);

  if (!platforms || platforms.length === 0) return null;

  return (
    <FilterSection
      title="Plateforme"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <View style={{ gap: 14 }}>
        {groups.map((group) => (
          <View key={group.key}>
            <Text
              style={{
                marginBottom: 6,
                marginLeft: 4,
                fontSize: 11,
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: 0.5,
                color: colors.textMuted,
              }}
            >
              {group.label}
            </Text>
            <View>
              {group.items.map((p) => (
                <CheckboxRow
                  key={p.id}
                  name={p.name}
                  checked={selectedIds.includes(p.id)}
                  onToggle={() => onToggle(p.id)}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    </FilterSection>
  );
}

// --------------------------------------------------------------------------
// Helpers (mêmes algos que la version web — duplication assumée pour ne pas
// créer un package partagé pour 30 lignes ; les types divergent légèrement).
// --------------------------------------------------------------------------

function groupPlatforms(platforms: Platform[]): PlatformGroup[] {
  const buckets = new Map<string, { label: string; items: Platform[] }>();

  for (const p of platforms) {
    const m = p.manufacturer;
    const key = m?.id !== undefined ? String(m.id) : OTHER_KEY;
    const label = m?.name ?? OTHER_LABEL;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.items.push(p);
    } else {
      buckets.set(key, { label, items: [p] });
    }
  }

  for (const bucket of buckets.values()) {
    bucket.items.sort(comparePlatformsByYearDesc);
  }

  const ordered: PlatformGroup[] = [];
  const others: PlatformGroup[] = [];
  for (const [key, { label, items }] of buckets.entries()) {
    const group = { key, label, items };
    if (key === OTHER_KEY) others.push(group);
    else ordered.push(group);
  }
  ordered.sort((a, b) => a.label.localeCompare(b.label));
  return [...ordered, ...others];
}

function comparePlatformsByYearDesc(a: Platform, b: Platform): number {
  const ya = a.release_year ?? null;
  const yb = b.release_year ?? null;
  if (ya === null && yb === null) return a.name.localeCompare(b.name);
  if (ya === null) return 1;
  if (yb === null) return -1;
  if (yb !== ya) return yb - ya;
  return a.name.localeCompare(b.name);
}
