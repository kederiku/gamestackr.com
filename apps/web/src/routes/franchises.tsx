import { useFranchises } from "@/api/queries";
import { FranchisesIndexPage } from "@/components/FranchisesIndexPage";

/**
 * Page d'index des franchises `/franchises` — wrapper data + délégation page riche.
 *
 * WHY : page éditoriale dédiée (hero + top par games_count + liste A-Z) qui
 *   remplace le rendu pills générique `TaxonomyIndexPage` — pattern jumeau
 *   de `/studios`. Donne une vraie valeur découverte (frise temporelle
 *   "1987 → 2024" par franchise, nb de jeux, scan alpha sectionné) au lieu
 *   d'un mur de pills indistinct.
 * STRUCTURE : route minimale → fetch via `useFranchises()` → délégation à
 *   `FranchisesIndexPage` (orchestrateur léger). Logique métier dans
 *   `useFranchisesFilter` (lib/), leaves dans `franchise/`.
 * DEPS : `useFranchises()` (TanStack Query, cache long catalog).
 */
export default function FranchisesIndexRoute() {
  const { data, isLoading, isError } = useFranchises();
  return <FranchisesIndexPage items={data} isLoading={isLoading} isError={isError} />;
}
