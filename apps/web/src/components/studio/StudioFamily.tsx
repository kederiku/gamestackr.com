import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Link } from "react-router";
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
 *   - Anim stagger 50ms (cap 400ms), reduced-motion aware
 *   - Sous-composants : `StudioFamilyCard`, `FamilyLogoPlaceholder`
 * DEPS : framer-motion, `StudioStatusBadge` (composant frère).
 */
export function StudioFamily({ parent, children }: StudioFamilyProps) {
  const reduceMotion = useReducedMotion();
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
        <h2
          id="studio-family-heading"
          className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[24px]"
        >
          Famille de studios
        </h2>
      </header>

      <div className="flex flex-col gap-6">
        {hasParent ? (
          <div>
            <p className="mb-2 font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
              Maison mère
            </p>
            <StudioFamilyCard company={parent} reduceMotion={reduceMotion} index={0} />
          </div>
        ) : null}

        {hasChildren ? (
          <div>
            <p className="mb-2 font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
              Filiales{" "}
              <span className="ml-1 font-normal text-text-dim tabular-nums">
                ({children.length})
              </span>
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleChildren.map((child, i) => (
                <StudioFamilyCard
                  key={child.id}
                  company={child}
                  reduceMotion={reduceMotion}
                  index={i}
                />
              ))}
            </div>
            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-4 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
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

interface StudioFamilyCardProps {
  company: CompanyMini;
  reduceMotion: boolean | null;
  index: number;
}

/** Card compacte parent/child : logo + nom + status. Link vers la fiche
 *  studio. Hover discret aligné sur le pattern PlaylistAccordion.
 *  Anim entrance stagger (delay = index × 50ms) désactivable en
 *  reduced-motion. */
function StudioFamilyCard({ company, reduceMotion, index }: StudioFamilyCardProps) {
  // Cap delay à 400ms : au-delà l'utilisateur attend visiblement, la
  // cascade perd son sens. Studios avec 30+ filiales : seules les 8
  // premières "cascadent".
  const delay = Math.min(index * 0.05, 0.4);

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={reduceMotion ? undefined : { duration: 0.25, delay, ease: "easeOut" }}
    >
      <Link
        to={`/studios/${company.slug}`}
        className="card-interactive group/family-card flex items-center gap-3 px-3.5 py-3 hover:-translate-y-px"
      >
        {/* Logo : petit, ICON-style avec ring subtil. Placeholder initial si null. */}
        <div className="shrink-0 overflow-hidden rounded-lg ring-1 ring-white/[0.06] transition-shadow group-hover/family-card:ring-white/15">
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
          <p className="truncate font-display font-semibold text-[14px] text-text -tracking-[0.01em]">
            {company.name}
          </p>
          {company.status ? (
            <p className="mt-1">
              <StudioStatusBadge status={company.status} />
            </p>
          ) : null}
        </div>
      </Link>
    </motion.div>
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
