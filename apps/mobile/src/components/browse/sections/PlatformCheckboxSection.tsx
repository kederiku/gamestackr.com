import type { Platform } from "@gamestackr/api-client";
import { LinearGradient } from "expo-linear-gradient";
import { Check } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { usePlatforms } from "@/api/queries";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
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
  const groups = useMemo<PlatformGroup[]>(() => groupPlatforms(platforms ?? []), [platforms]);

  if (!platforms || platforms.length === 0) return null;

  return (
    <FilterSection
      title="Plateforme"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <View className="gap-4">
        {groups.map((group) => (
          <View key={group.key}>
            <Text className="mb-1.5 font-semibold text-text-muted text-xs uppercase tracking-wider">
              {group.label}
            </Text>
            <View>
              {group.items.map((p) => (
                <PlatformCheckbox
                  key={p.id}
                  name={p.name}
                  year={p.release_year ?? null}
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

interface PlatformCheckboxProps {
  name: string;
  year: number | null;
  checked: boolean;
  onToggle: () => void;
}

function PlatformCheckbox({ name, year, checked, onToggle }: PlatformCheckboxProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={year !== null ? `${name}, sortie en ${year}` : name}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 8,
        paddingHorizontal: 6,
        borderRadius: 6,
        backgroundColor: pressed ? `${colors.bgChip}99` : "transparent",
      })}
    >
      {checked ? (
        <LinearGradient
          colors={[...GRADIENT_COLORS]}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={11} color="#ffffff" strokeWidth={3} />
        </LinearGradient>
      ) : (
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            borderWidth: 2,
            borderColor: `${colors.textMuted}66`,
            backgroundColor: "transparent",
          }}
        />
      )}
      <Text className="flex-1 text-sm text-text" numberOfLines={1}>
        {name}
      </Text>
      <Text className="text-text-dim text-xs" style={{ fontVariant: ["tabular-nums"] }}>
        {year ?? "—"}
      </Text>
    </Pressable>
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
