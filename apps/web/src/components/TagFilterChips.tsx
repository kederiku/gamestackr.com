import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { Chip } from "./Chip";

type Tag = components["schemas"]["Tag"];

interface TagFilterChipsProps {
  tags: Tag[];
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
}

export function TagFilterChips({ tags, selectedSlugs, onToggle }: TagFilterChipsProps) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
      {tags.filter(hasSlug).map((tag) => (
        <Chip
          key={tag.id}
          label={tag.name}
          active={selectedSlugs.includes(tag.slug)}
          onClick={() => onToggle(tag.slug)}
        />
      ))}
    </div>
  );
}
