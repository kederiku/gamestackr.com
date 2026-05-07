import { useTags } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

export default function TagsIndexRoute() {
  const { data, isLoading, isError } = useTags();
  return (
    <TaxonomyIndexPage
      taxonomyKind="tags"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
