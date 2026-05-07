import { useGenres } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

export default function GenresIndexRoute() {
  const { data, isLoading, isError } = useGenres();
  return (
    <TaxonomyIndexPage
      taxonomyKind="genres"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
