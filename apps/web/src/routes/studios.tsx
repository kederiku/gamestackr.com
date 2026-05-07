import { useStudios } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

export default function StudiosIndexRoute() {
  // useStudios = useCompanies filtré par has_games=true côté API.
  const { data, isLoading, isError } = useStudios();
  return (
    <TaxonomyIndexPage
      taxonomyKind="studios"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
