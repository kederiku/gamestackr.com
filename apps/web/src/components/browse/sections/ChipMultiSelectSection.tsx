import { Chip } from "@/components/Chip";
import { FilterSection } from "../FilterSection";

interface Item {
  id: number;
  name: string;
}

interface ChipMultiSelectSectionProps {
  title: string;
  items: Item[] | undefined;
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Section générique multi-select à chips (gradient quand actif). Powers
 *  Genre / Tag / Platform — toutes ont le même contrat (`{id, name}` + toggle).
 *
 *  Wrap-flex au lieu de scroll horizontal : dans le drawer/sidebar, l'espace
 *  vertical est plus libre, l'utilisateur préfère voir toutes les options. */
export function ChipMultiSelectSection({
  title,
  items,
  selectedIds,
  onToggle,
}: ChipMultiSelectSectionProps) {
  if (!items || items.length === 0) return null;
  return (
    <FilterSection
      title={title}
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.id}
            label={item.name}
            active={selectedIds.includes(item.id)}
            onClick={() => onToggle(item.id)}
          />
        ))}
      </div>
    </FilterSection>
  );
}
