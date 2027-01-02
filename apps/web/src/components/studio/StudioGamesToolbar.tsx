import { GamesToolbar, type GamesToolbarProps } from "@/components/taxonomy/GamesToolbar";

interface StudioGamesToolbarProps extends GamesToolbarProps {
  decadeFilter: number | null;
  onDecadeFilterChange: (decade: number | null) => void;
  availableDecades: readonly { decade: number; count: number }[];
}

export function StudioGamesToolbar({
  decadeFilter,
  onDecadeFilterChange,
  availableDecades,
  ...props
}: StudioGamesToolbarProps) {
  return (
    <GamesToolbar
      {...props}
      searchLabel="Rechercher dans les jeux du studio"
      filter={{
        label: "Filtrer par décennie",
        value: decadeFilter,
        onChange: onDecadeFilterChange,
        all: "Toutes",
        allMobile: "Toutes dates",
        options: availableDecades.map(({ decade, count }) => ({
          value: decade,
          label: `${decade}–${decade + 9}`,
          count,
        })),
      }}
    />
  );
}
