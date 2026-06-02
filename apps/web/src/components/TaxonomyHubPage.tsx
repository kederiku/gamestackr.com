import { type Game, hasSlug } from "@gamestackr/api-client";
import { PackageX, ServerCrash } from "lucide-react";
import type { ReactNode } from "react";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

type TaxonomyKind = "genres" | "franchises" | "tags" | "studios" | "platforms" | "age-ratings";

interface TaxonomyHubPageProps {
  /** Slug courant (sert juste pour la canonical URL côté useDocumentMeta). */
  slug: string;
  /** Type d'entité — utilisé pour le path de breadcrumb intermédiaire et le label. */
  taxonomyKind: TaxonomyKind;
  /** Le nom affiché en H1 et title. */
  name: string | undefined;
  /** Description optionnelle (champ `description` du modèle ou copy custom). */
  description?: string | null;
  /** Compteur affiché sous le titre — "52 jeux", "3 jeux", etc. */
  gamesCount?: number;
  /** Subtitle alternatif si on veut surcharger le compteur (ex: "Studio basé à Tokyo"). */
  subtitle?: string;
  /** Liste des jeux à afficher. */
  games: Game[];
  /** États du fetch parent (entité taxonomy). */
  isLoading: boolean;
  isError: boolean;
  /** Erreur du fetch secondaire (jeux de la taxonomy) — affiche un état
   *  d'erreur dans la section jeux au lieu d'un "aucun jeu" trompeur. */
  gamesError?: boolean;
  /** Slot pour ajouter un bloc custom (ex: avatar studio, drapeau plateforme). */
  headerExtra?: ReactNode;
}

const KIND_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genre",
  franchises: "Franchise",
  tags: "Tag",
  studios: "Studio",
  platforms: "Plateforme",
  "age-ratings": "Classification",
};

const KIND_INDEX_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genres",
  franchises: "Franchises",
  tags: "Tags",
  studios: "Studios",
  platforms: "Plateformes",
  "age-ratings": "Classifications",
};

const SITE_URL = "https://gamestackr.com";

/**
 * Page hub réutilisable — wrapper visuel partagé par tous les hubs taxonomies.
 *
 * WHY : 1 composant pour /genres/:slug, /franchises/:slug, /tags/:slug,
 *   /platforms/:slug, /age-ratings/:slug. Chaque route fait sa cascade
 *   d'appels (entity → games) puis délègue le rendu ici. Garantit cohérence
 *   visuelle et SEO across toutes les taxonomies.
 * STRUCTURE :
 *   - StructuredData : CollectionPage + BreadcrumbList JSON-LD
 *   - Breadcrumbs (Home → Index taxonomy → page courante)
 *   - Header : h1 (name) + subtitle (count ou prop) + description optionnelle
 *   - headerExtra slot (logo studio, drapeau plateforme, etc.)
 *   - Grille `GameCardGrid` des jeux + EmptyState si zéro
 * DEPS :
 *   - Props : `slug`, `taxonomyKind`, `name`, `description`, `subtitle`,
 *     `gamesCount`, `games`, `isLoading`, `isError`, `gamesError`,
 *     `headerExtra` slot
 *   - Sous-composants partagés : Breadcrumbs, EmptyState, GameCardGrid, etc.
 * - Le grid des jeux filtrés par cette taxonomy
 *
 * Le maillage interne est dense : chaque GameCard linke vers /games/<slug>,
 * Google découvre les fiches via cette page.
 */
export function TaxonomyHubPage({
  slug,
  taxonomyKind,
  name,
  description,
  gamesCount,
  subtitle,
  games,
  isLoading,
  isError,
  gamesError = false,
  headerExtra,
}: TaxonomyHubPageProps) {
  const kindLabel = KIND_LABELS[taxonomyKind];
  const indexLabel = KIND_INDEX_LABELS[taxonomyKind];
  const canonicalPath = `/${taxonomyKind}/${slug}`;
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;

  // Description à exposer aux moteurs : si la description du modèle est vide,
  // on fabrique une copie générique à partir du nom + count. Évite les
  // duplicates content "Description vide" dans les SERP.
  const seoDescription =
    description && description.trim().length > 0
      ? description
      : gamesCount && gamesCount > 0
        ? `Tous les jeux ${kindLabel.toLowerCase()} ${name} sur Gamestackr — ${gamesCount} jeu${gamesCount > 1 ? "x" : ""} à découvrir avec leurs walkthroughs vidéo.`
        : `Découvrez les jeux ${kindLabel.toLowerCase()} ${name} sur Gamestackr.`;

  useDocumentMeta({
    title: name ? `${name} — ${kindLabel}` : undefined,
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
        title="Page introuvable"
        description="Cette taxonomy n'existe pas ou a été retirée."
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "Accueil", path: "/" },
    { name: "Catalogue", path: "/browse" },
    { name: indexLabel, path: `/${taxonomyKind}` },
    { name },
  ];

  // Jeux exploitables (slug présent) — le slug est read-only côté DRF (toujours
  // là en lecture), mais on filtre défensivement pour ne jamais throw au rendu
  // du JSON-LD / de la grille si l'invariant backend est violé.
  const gamesWithSlug = games.filter(hasSlug);

  // CollectionPage JSON-LD : signale aux moteurs qu'on liste un ensemble de
  // VideoGame liés à cette taxonomy. Combine bien avec BreadcrumbList.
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

  return (
    <div className="pb-12">
      <StructuredData data={collectionSchema} />
      <StructuredData data={breadcrumbSchema} />
      <Breadcrumbs items={breadcrumbs} />

      <header className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        {headerExtra ? <div className="mb-4">{headerExtra}</div> : null}
        {/* Eyebrow kindLabel — passe en mono uppercase tracking-wide aligné
         *  sur le DS (vs accent-to bold qui doublonnait visuellement avec
         *  les autres signaux accent de la page). */}
        <span className="inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          {kindLabel}
        </span>
        <h1 className="mt-3 h-display-xl text-text">{name}</h1>
        {subtitle ? (
          <p className="mt-3 font-mono text-[12px] text-text-muted tracking-[0.02em]">{subtitle}</p>
        ) : gamesCount !== undefined ? (
          <p className="mt-3 font-mono text-[12px] text-text-muted tabular-nums tracking-[0.02em]">
            {gamesCount} jeu{gamesCount > 1 ? "x" : ""}
          </p>
        ) : null}
        {description && description.trim().length > 0 ? (
          <p className="mt-5 max-w-prose text-[15px] text-text-muted leading-relaxed sm:text-base">
            {description}
          </p>
        ) : null}
      </header>

      <section className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
        {gamesError ? (
          // Le fetch des jeux a échoué (réseau / 5xx) — on distingue ce cas du
          // "aucun jeu rattaché" qui serait trompeur quand la requête a planté.
          <EmptyState
            icon={ServerCrash}
            title="Erreur de chargement"
            description="Impossible de récupérer les jeux pour l'instant. Réessaie dans un instant."
          />
        ) : gamesWithSlug.length === 0 ? (
          <EmptyState
            icon={PackageX}
            title="Aucun jeu pour le moment"
            description={`Pas encore de jeu rattaché à ce ${kindLabel.toLowerCase()}.`}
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
