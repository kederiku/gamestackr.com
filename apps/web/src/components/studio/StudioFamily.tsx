import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";
import { StudioStatusBadge } from "./StudioStatusBadge";

type CompanyDetail = components["schemas"]["CompanyDetail"];
type CompanyMini = components["schemas"]["CompanyMini"];

interface StudioFamilyProps {
  parent: CompanyDetail["parent"] | null;
  children: readonly CompanyMini[];
}

/** Section "Famille de studios" : parent + filiales en cards compactes.
 *  Affichée uniquement si au moins une relation existe (parent OU children
 *  non vide). Pattern Letterboxd "Studio family" ou Wikipedia subsidiaries. */
export function StudioFamily({ parent, children }: StudioFamilyProps) {
  const hasParent = parent !== null;
  const hasChildren = children.length > 0;
  if (!hasParent && !hasChildren) return null;

  return (
    <section aria-labelledby="studio-family-heading">
      <header className="mb-4">
        <h2
          id="studio-family-heading"
          className="font-semibold text-text text-2xl tracking-tight"
        >
          Famille de studios
        </h2>
      </header>

      <div className="flex flex-col gap-6">
        {hasParent ? (
          <div>
            <p className="mb-2 font-medium text-text-dim text-[11px] uppercase tracking-wider">
              Maison mère
            </p>
            <StudioFamilyCard company={parent} />
          </div>
        ) : null}

        {hasChildren ? (
          <div>
            <p className="mb-2 font-medium text-text-dim text-[11px] uppercase tracking-wider">
              Filiales{" "}
              <span className="ml-1 font-normal text-text-dim tabular-nums">
                ({children.length})
              </span>
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {children.map((child) => (
                <StudioFamilyCard key={child.id} company={child} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

interface StudioFamilyCardProps {
  company: CompanyMini;
}

/** Card compacte parent/child : logo + nom + status. Link vers la fiche
 *  studio. Hover discret aligné sur le pattern PlaylistAccordion. */
function StudioFamilyCard({ company }: StudioFamilyCardProps) {
  return (
    <Link
      to={`/studios/${company.slug}`}
      className="group/family-card flex items-center gap-3 rounded-xl border border-bg-divider/30 bg-bg-elevated/60 px-3 py-2.5 transition-all duration-200 hover:-translate-y-px hover:border-bg-divider/60 hover:bg-bg-elevated hover:shadow-sm"
    >
      {/* Logo : petit, ICON-style avec ring subtil. Placeholder initial si null. */}
      <div className="shrink-0 overflow-hidden rounded-lg ring-1 ring-bg-divider/40">
        {company.logo_url ? (
          <img
            src={company.logo_url}
            alt=""
            width={40}
            height={40}
            className="size-10 bg-bg-elevated object-contain"
            loading="lazy"
          />
        ) : (
          <FamilyLogoPlaceholder name={company.name} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[15px] text-text tracking-tight">
          {company.name}
        </p>
        {company.status ? (
          <p className="mt-0.5">
            <StudioStatusBadge status={company.status} />
          </p>
        ) : null}
      </div>
    </Link>
  );
}

function FamilyLogoPlaceholder({ name }: { name: string }) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <div className="flex size-10 items-center justify-center bg-gradient-to-br from-accent-from to-accent-to">
      <span className="text-shadow-card font-bold text-base text-white">{initial}</span>
    </div>
  );
}
