import { api } from "@/api/queries";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";

export default function FranchisesIndexScreen() {
  const { data, isLoading, isError } = api.useFranchises();
  return (
    <TaxonomyIndexScreen
      taxonomyKind="franchises"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
