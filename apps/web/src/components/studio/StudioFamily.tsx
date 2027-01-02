import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { useState } from "react";
import { Link } from "react-router";
import { TaxonomyMark } from "@/components/taxonomy/TaxonomyMark";
import { StudioStatusBadge } from "./StudioStatusBadge";

type CompanyDetail = components["schemas"]["CompanyDetail"];
type CompanyMini = components["schemas"]["CompanyMini"];

interface StudioFamilyProps {
  parent: CompanyDetail["parent"] | null;
  children: readonly CompanyMini[];
}

/** Seuil au-dessus duquel on tronque la grille children et propose un
 *  bouton "Afficher les N restantes". Pour les groupes massifs type
 *  Xbox Game Studios / Sony Interactive qui ont 20+ filiales — évite
 *  un DOM trop long et un mur de cards à scroller. */
const CHILDREN_VISIBLE_DEFAULT = 12;

/**
 * Section "Famille de studios" — parent + filiales en cards compactes.
 *
 * WHY : pattern Letterboxd "Studio family" / Wikipedia subsidiaries.
 *   Visualise la structure corporate (Xbox Game Studios → 343i / Mojang / …).
 *   Affichée uniquement si au moins une relation existe. Cap les filiales à
 *   12 visibles + bouton "Afficher les N restantes" pour les groupes massifs.
 * STRUCTURE :
 *   - Header h2 "Famille de studios"
 *   - Block "Maison mère" : 1 card pour le parent (si présent)
 *   - Block "Filiales (N)" : grille 1-2 cols de `StudioFamilyCard`
 *   - Sous-composants : `StudioFamilyCard`, `FamilyLogoPlaceholder`
 * DEPS : `StudioStatusBadge` (composant frère).
 */
export function StudioFamily({ parent, children }: StudioFamilyProps) {
  const [showAll, setShowAll] = useState(false);

  const hasParent = parent !== null;
  const hasChildren = children.length > 0;
  if (!hasParent && !hasChildren) return null;

  const visibleChildren =
    showAll || children.length <= CHILDREN_VISIBLE_DEFAULT
      ? children
      : children.slice(0, CHILDREN_VISIBLE_DEFAULT);
  const remaining = children.length - visibleChildren.length;

  return (
    <section aria-labelledby="studio-family-heading">
      <header className="mb-4">
        <h2 id="studio-family-heading" className="h-display-lg">
          Famille de studios
        </h2>
      </header>

      <div className="flex flex-col gap-6">
        {hasParent ? (
          <div>
            <p className="mb-2 font-medium text-sm text-text-muted">Maison mère</p>
            <StudioFamilyCard company={parent} />
          </div>
        ) : null}

        {hasChildren ? (
          <div>
            <p className="mb-2 font-medium text-sm text-text-muted">
              Filiales{" "}
              <span className="ml-1 font-normal text-text-dim tabular-nums">
                ({children.length})
              </span>
            </p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-2">
              {visibleChildren.map((child) => (
                <StudioFamilyCard key={child.id} company={child} />
              ))}
            </div>
            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="action-secondary mt-3"
              >
                Afficher les {remaining} {pluralize(remaining, "restante")}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function StudioFamilyCard({ company }: { company: CompanyMini }) {
  return (
    <Link
      to={`/studios/${company.slug}`}
      className="card-interactive flex h-full items-center gap-3 p-3"
    >
      <TaxonomyMark name={company.name} logo={company.logo_url} />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere font-semibold text-sm">{company.name}</p>
        {company.status ? (
          <p className="mt-1">
            <StudioStatusBadge status={company.status} />
          </p>
        ) : null}
      </div>
    </Link>
  );
}
