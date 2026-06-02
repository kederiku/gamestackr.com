import { type Game, hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { PackageX, ServerCrash } from "lucide-react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

type FranchiseDetail = components["schemas"]["FranchiseDetail"];

interface FranchiseHubPageProps {
  /** Slug courant — sert au canonical URL et au schema JSON-LD. */
  slug: string;
  /** Données franchise (chargées par la route). */
  franchise: FranchiseDetail | undefined;
  /** Liste des jeux de la franchise. */
  games: Game[];
  /** États du fetch parent (franchise). */
  isLoading: boolean;
  isError: boolean;
  /** Erreur du fetch secondaire (jeux de la franchise) — affiche un état
   *  d'erreur dans la section jeux au lieu d'un "aucun jeu" trompeur. */
  gamesError?: boolean;
}

const SITE_URL = "https://gamestackr.com";

/**
 * Page hub franchise — fiche éditoriale dédiée vs `TaxonomyHubPage` générique.
 *
 * WHY : la franchise a une signature visuelle propre (badge initiale gradient
 *   brand + frise temporelle "1987 → 2024" + N années d'histoire) qui mérite
 *   un layout dédié plutôt que le rendu générique partagé avec les genres/
 *   tags. Pattern Letterboxd "Director page" — l'identité de l'entité est
 *   mise en avant en hero, la grille de jeux suit en dessous.
 * STRUCTURE :
 *   - StructuredData : CollectionPage + BreadcrumbList JSON-LD
 *   - Breadcrumbs (Home → Catalogue → Franchises → nom)
 *   - Hero éditorial 2-col : badge gradient brand 140×140 + bloc texte
 *     (eyebrow "Franchise" + h-display + meta enrichie + description)
 *   - Section "Jeux de la franchise" : eyebrow + count + grille
 * DEPS : Props uniquement (route fait le fetch). Sous-composants partagés
 *   `Breadcrumbs`, `EmptyState`, `GameCardGrid`, `StructuredData`.
 */
export function FranchiseHubPage({
  slug,
  franchise,
  games,
  isLoading,
  isError,
  gamesError = false,
}: FranchiseHubPageProps) {
  const canonicalPath = `/franchises/${slug}`;
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;

  const name = franchise?.name;
  const description = franchise?.description;
  const gamesCount = franchise?.games_count ?? 0;
  const firstYear = franchise?.first_release_year ?? null;
  const lastYear = franchise?.last_release_year ?? null;

  // Description SEO : description du modèle, ou fallback construit pour
  // éviter les "Description vide" dans les SERP.
  const seoDescription =
    description && description.trim().length > 0
      ? description
      : gamesCount > 0
        ? `Tous les jeux de la franchise ${name} sur GameStackr — ${gamesCount} jeu${gamesCount > 1 ? "x" : ""} à découvrir avec leurs walkthroughs vidéo.`
        : `Découvrez la franchise ${name} sur GameStackr.`;

  useDocumentMeta({
    title: name ? `${name} — Franchise` : undefined,
    description: name ? seoDescription : undefined,
    canonicalUrl,
    ogType: "website",
  });

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !name) {
    return (
      <EmptyState
        icon={PackageX}
        title="Franchise introuvable"
        description="Cette franchise n'existe pas ou a été retirée du catalogue."
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    { name: "Franchises", path: "/franchises" },
    { name },
  ];

  // Calcul "années d'histoire" : last - first si les 2 sont présents. Si
  // identiques (single-year), on omet (rien à dire). Sinon ça enrichit le
  // sous-titre avec un signal de longévité.
  const yearsSpan =
    firstYear != null && lastYear != null && lastYear > firstYear ? lastYear - firstYear : null;

  // Jeux exploitables (slug présent) — filtre défensif pour ne jamais throw au
  // rendu du JSON-LD / de la grille si un slug manque (invariant backend).
  const gamesWithSlug = games.filter(hasSlug);

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description: seoDescription,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: gamesWithSlug.length,
      itemListElement: gamesWithSlug.slice(0, 20).map((g, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/games/${g.slug}`,
        name: g.name,
      })),
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: b.name,
      item: b.path ? `${SITE_URL}${b.path}` : canonicalUrl,
    })),
  };

  const initial = name.charAt(0).toUpperCase();
  const yearRangeLabel = formatYearRange(firstYear, lastYear);

  return (
    <div className="pb-12">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      {/* Hero éditorial 2-col : badge gradient brand à gauche (signature
       *  cohérente avec les TopCard/ListCard de l'index) + bloc texte à
       *  droite. Mobile : badge centré, texte centré (single col). */}
      <header className="mx-auto max-w-[1680px] px-4 pt-8 pb-10 sm:px-6 lg:px-8 lg:pt-12">
        <div className="flex flex-col items-center gap-7 text-center sm:flex-row sm:items-start sm:gap-8 sm:text-left">
          {/* Badge initiale 140×140 gradient brand + inset shadow + ring blanc
           *  + drop-shadow opaque. Pattern signature cohérent avec le logo
           *  mark Header / FranchisesIndexTopCard. */}
          <div
            aria-hidden="true"
            className="flex size-[120px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-accent-from to-accent-to font-display font-semibold text-[56px] text-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] ring-1 ring-white/10 sm:size-[140px] sm:text-[64px]"
          >
            {initial}
          </div>

          <div className="flex min-w-0 max-w-3xl flex-1 flex-col items-center gap-3 sm:items-start">
            <span className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
              Franchise
            </span>
            <h1 className="font-display font-semibold text-text text-[clamp(2rem,4.5vw,3.5rem)] leading-[1] -tracking-[0.03em]">
              {name}
            </h1>

            {/* Meta line enrichie : X jeux · Y années d'histoire · From → To.
             *  Dividers `·` text-faint. Skip gracieux des parts vides. */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-medium font-mono text-[12px] text-text-muted tracking-[0.04em] sm:justify-start">
              {gamesCount > 0 ? (
                <span className="tabular-nums">
                  {gamesCount} jeu{gamesCount > 1 ? "x" : ""}
                </span>
              ) : null}
              {yearsSpan ? (
                <>
                  {gamesCount > 0 ? <Dot /> : null}
                  <span className="tabular-nums">
                    {yearsSpan} {yearsSpan > 1 ? "années" : "année"} d'histoire
                  </span>
                </>
              ) : null}
              {yearRangeLabel ? (
                <>
                  {gamesCount > 0 || yearsSpan ? <Dot /> : null}
                  <span className="tabular-nums text-accent-to">{yearRangeLabel}</span>
                </>
              ) : null}
            </div>

            {description && description.trim().length > 0 ? (
              <p className="mt-3 max-w-prose text-[15px] text-text-muted leading-relaxed sm:text-base">
                {description}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {/* Section "Jeux de la franchise" — eyebrow + titre + count + grille. */}
      <section className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
        <header className="mb-6">
          <span className="mb-1.5 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
            Catalogue
          </span>
          <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[24px]">
            Jeux de la franchise
            {gamesCount > 0 ? (
              <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
                ({gamesCount})
              </span>
            ) : null}
          </h2>
        </header>

        {gamesError ? (
          // Le fetch des jeux a échoué (réseau / 5xx) — distinct du "aucun jeu
          // rattaché" qui serait trompeur quand la requête a planté.
          <EmptyState
            icon={ServerCrash}
            title="Erreur de chargement"
            description="Impossible de récupérer les jeux pour l'instant. Réessaie dans un instant."
          />
        ) : gamesWithSlug.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucun jeu pour le moment"
            description="Pas encore de jeu rattaché à cette franchise."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {gamesWithSlug.map((g) => (
              <GameCardGrid
                key={g.id}
                slug={g.slug}
                name={g.name}
                assets={g.assets}
                year={g.first_release_year}
                category={g.category}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Dot() {
  return (
    <span aria-hidden="true" className="text-text-faint">
      ·
    </span>
  );
}

/** Formate "1987 → 2024" / "Depuis 1987" / "Jusqu'à 2024" / null selon les
 *  valeurs présentes. Single-year ne s'affiche pas (le yearsSpan suffit). */
function formatYearRange(first: number | null, last: number | null): string | null {
  if (first == null && last == null) return null;
  if (first != null && last != null) {
    if (first === last) return String(first);
    return `${first} → ${last}`;
  }
  if (first != null) return `Depuis ${first}`;
  return last != null ? `Jusqu'à ${last}` : null;
}
