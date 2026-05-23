import type { Platform } from "@gamestackr/api-client";
import { Check } from "lucide-react";
import { useMemo } from "react";
import { usePlatforms } from "@/api/queries";
import { cn } from "@/lib/cn";
import { FilterSection } from "../FilterSection";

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

/**
 * Section filtre plateformes — groupée par constructeur, year DESC.
 *
 * WHY : variante spécialisée de `CheckboxListSection`. Layout différent
 *   (groupes par manufacturer, ordre intra-groupe par release_year) → pas
 *   factorisable dans la version générique. Auto-fetch ses propres données
 *   pour rester self-contained (pas de prop `items`).
 * STRUCTURE : `<FilterSection>` + boucle `groups[]` (manufacturer Sony /
 *   Microsoft / Nintendo / …), bucket "Autre" en fin de liste. Tri
 *   intra-groupe : year DESC + tiebreaker name ASC.
 * DEPS :
 *   - `usePlatforms()` (TanStack Query, cache long)
 *   - `FilterSection`, `cn`
 */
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
      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.key}>
            <h3 className="mb-1.5 font-medium text-text-dim text-xs uppercase tracking-wider">
              {group.label}
            </h3>
            <ul className="space-y-0.5">
              {group.items.map((p) => (
                <li key={p.id}>
                  <PlatformCheckbox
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
    </FilterSection>
  );
}

interface PlatformCheckboxProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

function PlatformCheckbox({ name, checked, onToggle }: PlatformCheckboxProps) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-md py-1.5 pr-2 pl-1.5 transition-colors hover:bg-bg-chip/60">
      {/* `peer` + `sr-only` : la checkbox native reste accessible clavier
       *  (Tab focus, Space toggle) mais invisible. Le faux checkbox visuel
       *  utilise `peer-focus-visible:` pour rendre le focus visible quand
       *  l'utilisateur navigue au clavier. */}
      <input type="checkbox" checked={checked} onChange={onToggle} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent-to/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg",
          checked
            ? "border-transparent bg-gradient-to-br from-accent-from to-accent-to"
            : "border-text-muted/40 bg-transparent",
        )}
      >
        {checked ? <Check size={11} strokeWidth={3} className="text-white" /> : null}
      </span>
      <span className="flex-1 text-sm text-text">{name}</span>
    </label>
  );
}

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
