import { useStudios } from "@/api/queries";
import { StudiosIndexPage } from "@/components/StudiosIndexPage";

/**
 * Page d'index des studios — vue éditoriale "top + A-Z".
 *
 * WHY : layout distinct des autres taxonomies (genres/franchises/tags qui
 *   utilisent `TaxonomyIndexPage`) — les studios méritent une vue plus
 *   riche (logos, pays, années). `useStudios` = `useCompanies` filtré par
 *   `has_games=true` côté API pour éviter d'afficher les vides.
 * STRUCTURE : délégué à `StudiosIndexPage` (hero + top studios + liste A-Z).
 * DEPS : `useStudios()` (TanStack Query).
 */
export default function StudiosIndexRoute() {
  const { data, isLoading, isError } = useStudios();
  return <StudiosIndexPage items={data} isLoading={isLoading} isError={isError} />;
}
