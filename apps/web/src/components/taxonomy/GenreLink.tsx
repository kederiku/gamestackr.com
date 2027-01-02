import type { Genre } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { Link } from "react-router";
import { genreIcon } from "@/lib/genreIcon";
import { ICON_SIZE } from "@/lib/icons";

export function GenreLink({ genre }: { genre: Genre & { slug: string } }) {
  const Icon = genreIcon(genre.slug);
  const count = genre.games_count;
  return (
    <Link
      to={`/genres/${genre.slug}`}
      className="card-interactive group flex h-full min-h-14 items-center gap-2 p-3 sm:gap-4 sm:px-5 sm:py-4"
    >
      <Icon aria-hidden="true" size={ICON_SIZE["2xl"]} className="shrink-0 text-accent" />
      <span className="min-w-0">
        <span className="block wrap-anywhere font-semibold text-sm group-hover:text-accent sm:text-base">
          {genre.name}
        </span>
        {count != null && (
          <span className="mt-0.5 block text-text-dim text-xs tabular-nums sm:text-sm">
            {count} {pluralize(count, "jeu", "jeux")}
          </span>
        )}
      </span>
    </Link>
  );
}
