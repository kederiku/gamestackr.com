import { useGenres } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";

export default function GenresIndexScreen() {
  const { data, isLoading, isError } = useGenres();
  return (
    <TaxonomyIndexScreen
      taxonomyKind="genres"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
