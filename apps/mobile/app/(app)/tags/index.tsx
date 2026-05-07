import { useTags } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";

export default function TagsIndexScreen() {
  const { data, isLoading, isError } = useTags();
  return (
    <TaxonomyIndexScreen
      taxonomyKind="tags"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
