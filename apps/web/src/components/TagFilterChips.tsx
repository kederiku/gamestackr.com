import type { components } from "@gamestackr/api-types";
import { Chip } from "./Chip";

type Tag = components["schemas"]["Tag"];

interface TagFilterChipsProps {
  tags: Tag[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}

export function TagFilterChips({ tags, selectedIds, onToggle }: TagFilterChipsProps) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
      {tags.map((tag) => (
        <Chip
          key={tag.id}
          label={tag.name}
          active={selectedIds.includes(tag.id)}
          onClick={() => onToggle(tag.id)}
        />
      ))}
    </div>
  );
}
