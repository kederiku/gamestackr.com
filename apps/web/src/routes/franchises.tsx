import { useFranchises } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

export default function FranchisesIndexRoute() {
  const { data, isLoading, isError } = useFranchises();
  return (
    <TaxonomyIndexPage
      taxonomyKind="franchises"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
