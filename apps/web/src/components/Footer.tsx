import { CONTACT_PATH, LEGAL_PATHS } from "@gamestackr/constants";
import { Link } from "react-router";
import { Brand } from "./Brand";
import { NAV_LINKS } from "./navigation";

const TAXONOMY_INDEX_LINKS = [
  { to: "/genres", label: "Genres" },
  { to: "/tags", label: "Tags" },
  { to: "/platforms", label: "Plateformes" },
  { to: "/age-ratings", label: "Classifications" },
] as const;

// "Légal" — pages RGPD / LCEN. URLs centralisées dans @gamestackr/constants
// (LEGAL_PATHS) pour rester synchro avec le router et le mobile.
const LEGAL_LINKS = [
  { to: LEGAL_PATHS.privacy, label: "Confidentialité" },
  { to: LEGAL_PATHS.legalNotice, label: "Mentions légales" },
  { to: LEGAL_PATHS.terms, label: "CGU" },
  { to: LEGAL_PATHS.cookies, label: "Cookies" },
] as const;

const GROUPS = [
  {
    title: "Navigation",
    label: "Navigation pied de page",
    links: [...NAV_LINKS, { to: CONTACT_PATH, label: "Contact" }],
  },
  { title: "Catégories", label: "Explorer les catégories", links: TAXONOMY_INDEX_LINKS },
  { title: "Légal", label: "Pages légales", links: LEGAL_LINKS },
];

export function Footer() {
  return (
    <footer className="mt-16 border-bg-divider border-t bg-bg-elevated">
      <div className="page-shell py-10">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link to="/" aria-label="GameStackr" className="inline-flex">
              <Brand />
            </Link>
            <p className="mt-4 max-w-xs text-sm text-text-muted leading-relaxed">
              Trouve les Let's Play de tes jeux préférés et reprends tes séries là où tu les as
              laissées.
            </p>
          </div>
          {GROUPS.map(({ title, label, links }) => (
            <nav key={label} aria-label={label}>
              <h2 className="mb-3 font-semibold text-sm">{title}</h2>
              <ul>
                {links.map(({ to, label }) => (
                  <li key={to}>
                    <Link
                      className="inline-block py-1.5 text-sm text-text-muted hover:text-accent"
                      to={to}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-8 border-bg-divider border-t pt-5 text-text-dim text-xs">
          © {new Date().getFullYear()} GameStackr. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
}
