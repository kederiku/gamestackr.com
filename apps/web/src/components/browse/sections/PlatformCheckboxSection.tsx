import type { Platform } from "@gamestackr/api-client";
import { memo, useMemo } from "react";
import { api } from "@/api/queries";
import { FilterSection } from "../FilterSection";
import { CheckboxRow } from "./CheckboxRow";

interface PlatformCheckboxSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

interface PlatformGroup {
  /** "ms" | "1" (manufacturer.id) | "other" — unique pour la key React. */
  key: string;
  label: string;
  /** Item le plus récent du groupe en premier (release_year DESC, null à la fin). */
  items: Platform[];
}

const OTHER_KEY = "other";
const OTHER_LABEL = "Autre";

export function PlatformCheckboxSection({ selectedIds, onToggle }: PlatformCheckboxSectionProps) {
  const { data: platforms } = api.usePlatforms();

  if (!platforms || platforms.length === 0) return null;

  return (
    <FilterSection
      title="Plateforme"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <PlatformOptions platforms={platforms} selectedIds={selectedIds} onToggle={onToggle} />
    </FilterSection>
  );
}

const PlatformOptions = memo(function PlatformOptions({
  platforms,
  selectedIds,
  onToggle,
}: PlatformCheckboxSectionProps & { platforms: Platform[] }) {
  const groups = useMemo(() => groupPlatforms(platforms), [platforms]);
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.key}>
          <h3 className="mb-1.5 font-medium text-text-dim text-xs uppercase tracking-wider">
            {group.label}
          </h3>
          <ul className="space-y-0.5">
            {group.items.map((p) => (
              <li key={p.id}>
                <CheckboxRow
                  name={p.name}
                  checked={selectedIds.includes(p.id)}
                  onToggle={() => onToggle(p.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
});

// --------------------------------------------------------------------------
// Helpers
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

  // Tri intra-groupe : year DESC (null à la fin), tiebreaker name ASC.
  for (const bucket of buckets.values()) {
    bucket.items.sort(comparePlatformsByYearDesc);
  }

  // Tri des groupes : alphabétique sur label, "Autre" toujours en dernier.
  const ordered: PlatformGroup[] = [];
  const others: PlatformGroup[] = [];
  for (const [key, { label, items }] of buckets.entries()) {
    const group = { key, label, items };
    if (key === OTHER_KEY) {
      others.push(group);
    } else {
      ordered.push(group);
    }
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
