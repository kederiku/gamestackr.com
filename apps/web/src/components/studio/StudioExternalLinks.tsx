import type { components } from "@gamestackr/api-types";
import {
  ExternalLink as ExternalLinkIcon,
  Globe,
  Linkedin,
  type LucideIcon,
  Twitter,
  Youtube,
} from "lucide-react";

type CompanyExternalLink = components["schemas"]["CompanyExternalLink"];

interface StudioExternalLinksProps {
  links: readonly CompanyExternalLink[];
}

/** Mapping kind → (label FR + icône Lucide). Les kinds non mappés
 *  retombent sur ExternalLinkIcon + label brut. */
interface LinkMeta {
  label: string;
  icon: LucideIcon;
}

const FALLBACK_META: LinkMeta = { label: "Lien externe", icon: ExternalLinkIcon };

const LINK_META: Record<string, LinkMeta> = {
  WIKIPEDIA: { label: "Wikipédia", icon: Globe },
  MOBYGAMES: { label: "MobyGames", icon: Globe },
  OFFICIAL: { label: "Site officiel", icon: Globe },
  TWITTER: { label: "Twitter / X", icon: Twitter },
  BLUESKY: { label: "Bluesky", icon: Globe },
  LINKEDIN: { label: "LinkedIn", icon: Linkedin },
  YOUTUBE: { label: "YouTube", icon: Youtube },
  IGDB: { label: "IGDB", icon: Globe },
  GIANTBOMB: { label: "Giant Bomb", icon: Globe },
  OTHER: { label: "Lien externe", icon: ExternalLinkIcon },
};

/**
 * Section "Liens externes" du studio — pills cliquables vers ressources tierces.
 *
 * WHY : aggrégateur des pointeurs externes vers les ressources tierces
 *   (Wikipedia, MobyGames, Twitter, LinkedIn, YouTube, IGDB, GiantBomb,
 *   Bluesky, site officiel). Utile pour l'utilisateur qui veut creuser
 *   au-delà de la fiche Gamestackr (encyclopédie, suivre le studio sur
 *   les réseaux, voir le portfolio MobyGames). NOTE : `OFFICIAL` est
 *   AUSSI exposé en CTA dans le `StudioHero` — duplication assumée car
 *   les rôles sont différents (CTA principal "Site officiel" en évidence
 *   vs liste complète plus discrète en bas de page). Pas de problème UX
 *   ni de bug : l'utilisateur qui voit les 2 ne les perçoit pas comme
 *   redondants. Graceful empty si zéro lien (la section ne se rend pas).
 * STRUCTURE :
 *   - `<section>` avec aria-labelledby (h2 "Liens externes")
 *   - Mapping `LINK_META: Record<kind, {label, icon}>` :
 *     - WIKIPEDIA → "Wikipédia" + Globe
 *     - MOBYGAMES → "MobyGames" + Globe
 *     - OFFICIAL → "Site officiel" + Globe
 *     - TWITTER → "Twitter / X" + Twitter (icône brand Lucide)
 *     - BLUESKY → "Bluesky" + Globe (Lucide n'a pas l'icône brand)
 *     - LINKEDIN → "LinkedIn" + Linkedin (icône brand)
 *     - YOUTUBE → "YouTube" + Youtube (icône brand)
 *     - IGDB, GIANTBOMB, OTHER → fallback générique
 *   - `<ul>` flex wrap de pills `<a target="_blank" rel="noopener noreferrer">`
 *   - Pill = h-9 rounded-pill border + icône 14px + label
 * DEPS : props `links` (CompanyExternalLink[] depuis CompanyDetail), icônes
 *   Lucide (`ExternalLink` icon comme fallback, brand icons spécifiques).
 */
export function StudioExternalLinks({ links }: StudioExternalLinksProps) {
  if (links.length === 0) return null;

  return (
    <section aria-labelledby="studio-external-links-heading">
      <header className="mb-3">
        <h2
          id="studio-external-links-heading"
          className="font-display font-semibold text-text text-[20px] -tracking-[0.02em]"
        >
          Liens externes
        </h2>
      </header>

      <ul className="flex flex-wrap gap-2">
        {links.map((link) => {
          const meta = LINK_META[link.kind] ?? FALLBACK_META;
          const Icon = meta.icon;
          return (
            <li key={link.id}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Icon size={14} strokeWidth={2} aria-hidden="true" />
                <span>{meta.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
