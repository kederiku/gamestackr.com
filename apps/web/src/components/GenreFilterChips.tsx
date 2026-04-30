import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { Chip } from "./Chip";

type Genre = components["schemas"]["Genre"];

interface GenreFilterChipsProps {
  genres: Genre[];
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
}

export function GenreFilterChips({ genres, selectedSlugs, onToggle }: GenreFilterChipsProps) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
      {genres.filter(hasSlug).map((genre) => (
        <Chip
          key={genre.id}
          label={genre.name}
          active={selectedSlugs.includes(genre.slug)}
          onClick={() => onToggle(genre.slug)}
        />
      ))}
    </div>
  );
}
