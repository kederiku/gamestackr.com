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

/** Section "Liens externes" : rangée de pills (icône + label) externalisant
 *  les pointeurs Wikipedia / MobyGames / Twitter / etc. Gracieux empty si
 *  pas de liens. `OFFICIAL` est aussi exposé dans le hero — pas de
 *  duplication problématique car les rôles sont différents (CTA principal
 *  vs liste complète). */
export function StudioExternalLinks({ links }: StudioExternalLinksProps) {
  if (links.length === 0) return null;

  return (
    <section aria-labelledby="studio-external-links-heading">
      <header className="mb-3">
        <h2
          id="studio-external-links-heading"
          className="font-semibold text-text text-xl tracking-tight"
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
                className="inline-flex h-9 items-center gap-2 rounded-pill border border-bg-divider/40 bg-bg-elevated/60 px-3 font-medium text-sm text-text transition-colors hover:border-text-dim/60 hover:bg-bg-elevated"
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
