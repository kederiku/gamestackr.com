import { useStudios } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";

export default function StudiosIndexScreen() {
  // useStudios = useCompanies filtré par has_games=true côté API.
  const { data, isLoading, isError } = useStudios();
  return (
    <TaxonomyIndexScreen
      taxonomyKind="studios"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
