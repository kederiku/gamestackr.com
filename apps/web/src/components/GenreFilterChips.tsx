import type { components } from "@gamestackr/api-types";
import { Chip } from "./Chip";

type Genre = components["schemas"]["Genre"];

interface GenreFilterChipsProps {
  genres: Genre[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}

export function GenreFilterChips({ genres, selectedIds, onToggle }: GenreFilterChipsProps) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
      {genres.map((genre) => (
        <Chip
          key={genre.id}
          label={genre.name}
          active={selectedIds.includes(genre.id)}
          onClick={() => onToggle(genre.id)}
        />
      ))}
    </div>
  );
}
