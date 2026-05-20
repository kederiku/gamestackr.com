import { useStudios } from "@/api/queries";
import { StudiosIndexPage } from "@/components/StudiosIndexPage";

export default function StudiosIndexRoute() {
  // useStudios = useCompanies filtré par has_games=true côté API.
  // La page dédiée `StudiosIndexPage` rend une vue riche : top studios +
  // liste A-Z avec logos / pays / années — vs les anciennes pills text-only
  // de `TaxonomyIndexPage` (encore utilisé par /genres, /franchises, /tags).
  const { data, isLoading, isError } = useStudios();
  return <StudiosIndexPage items={data} isLoading={isLoading} isError={isError} />;
}
