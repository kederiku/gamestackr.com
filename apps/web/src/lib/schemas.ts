import type { components } from "@gamestackr/api-types";
import { SITE_URL } from "@gamestackr/constants";

type GameDetail = components["schemas"]["GameDetail"];
type Creator = components["schemas"]["Creator"];
type Video = components["schemas"]["Video"];
type Playlist = components["schemas"]["Playlist"];
type CompanyDetail = components["schemas"]["CompanyDetail"];

/** schema.org/VideoGame pour la fiche détail jeu. Couvre les champs
 * utiles aux Rich Results : nom, image, description, genre, dev/publisher,
 * date de sortie, classifications PEGI/ESRB/etc.
 *
 * Doc : https://schema.org/VideoGame */
export function buildVideoGameSchema(game: GameDetail, canonicalUrl: string) {
  const developers = (game.companies ?? [])
    .filter((c) => c.role === "DEVELOPER")
    .map((c) => ({ "@type": "Organization", name: c.company.name }));
  const publishers = (game.companies ?? [])
    .filter((c) => c.role === "PUBLISHER")
    .map((c) => ({ "@type": "Organization", name: c.company.name }));

  const heroImage =
    game.assets?.find((a) => a.type === "HERO")?.image ?? game.assets?.[0]?.image ?? undefined;

  // Date de sortie : la première release ou first_release_year à défaut.
  const earliestReleaseDate =
    game.releases
      ?.map((r) => r.release_date)
      .filter((d): d is string => Boolean(d))
      .sort()[0] ?? (game.first_release_year ? `${game.first_release_year}-01-01` : undefined);

  // Classifications : on agrège les codes (PEGI 18, USK 16, ...). Google
  // accepte un string libre.
  const contentRating = (game.age_ratings ?? [])
    .map((r) => r.age_rating.label)
    .filter(Boolean)
    .join(", ");

  // sameAs : références d'autorité d'entité (Wikipedia, IGDB, site officiel).
  // C'est l'un des signaux les plus forts pour la reconnaissance/citation de
  // l'entité par les moteurs et les LLM (knowledge graph). Réutilise les
  // external_links déjà saisis (aucune migration). NB : on se limite aux `kind`
  // réellement présents dans `GameExternalLinkKindEnum` — MOBYGAMES/GIANTBOMB
  // n'existent que sur les Company (CompanyExternalLinkKindEnum), pas sur les
  // jeux : les inclure ici serait du code mort.
  const sameAs = (game.external_links ?? [])
    .filter((l) => ["WIKIPEDIA", "IGDB", "OFFICIAL"].includes(l.kind))
    .map((l) => l.url);

  return {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.name,
    description: game.description ?? undefined,
    image: heroImage,
    url: canonicalUrl,
    genre: (game.genres ?? []).map((g) => g.name),
    ...(developers.length > 0 && { author: developers }),
    ...(publishers.length > 0 && { publisher: publishers }),
    ...(earliestReleaseDate && { datePublished: earliestReleaseDate }),
    ...(contentRating && { contentRating }),
    ...(game.releases && game.releases.length > 0
      ? {
          gamePlatform: Array.from(new Set(game.releases.map((r) => r.platform.name))),
        }
      : {}),
    ...(sameAs.length > 0 && { sameAs }),
  };
}

/** schema.org/Organization pour la fiche studio. Couvre le nom, logo,
 * pays d'origine, date de fondation, parent organization, sameAs (Wikipedia,
 * Twitter, etc.). */
export function buildOrganizationSchema(company: CompanyDetail, canonicalUrl: string) {
  const sameAs = (company.external_links ?? [])
    .filter((l) => ["WIKIPEDIA", "TWITTER", "LINKEDIN", "OFFICIAL"].includes(l.kind))
    .map((l) => l.url);

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: company.name,
    url: canonicalUrl,
    ...(company.description && { description: company.description }),
    ...(company.logo_url && { logo: company.logo_url }),
    ...(company.founded_year && { foundingDate: String(company.founded_year) }),
    ...(company.country?.name && {
      address: { "@type": "PostalAddress", addressCountry: company.country.code },
    }),
    ...(company.parent && {
      parentOrganization: {
        "@type": "Organization",
        name: company.parent.name,
      },
    }),
    ...(sameAs.length > 0 && { sameAs }),
  };
}

/** schema.org/Person pour la fiche créateur. Le creator a un nom, un
 * avatar, un channel YouTube (URL externe). */
export function buildPersonSchema(creator: Creator, canonicalUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: creator.name,
    image: creator.avatar_url || undefined,
    url: canonicalUrl,
    ...(creator.channel_url && { sameAs: [creator.channel_url] }),
  };
}

/** schema.org/VideoObject pour le video player. Duration au format
 * ISO 8601 (PT1H30M = 1h30). */
export function buildVideoObjectSchema(video: Video, playlist: Playlist, canonicalUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: video.subtitle || `${playlist.creator.name} · ${playlist.game.name}`,
    thumbnailUrl: video.thumbnail_url || undefined,
    duration: secondsToISO8601(video.duration_seconds),
    // uploadDate : date d'ajout de la playlist sur Gamestackr (proxy honnête —
    // toutes les vidéos d'une playlist sont importées en une fois). Signal de
    // fraîcheur exigé par Google Video et les answer-engines pour la vidéo.
    ...(playlist.created_at && { uploadDate: playlist.created_at }),
    embedUrl: `https://www.youtube.com/embed/${video.youtube_id}`,
    contentUrl: `https://www.youtube.com/watch?v=${video.youtube_id}`,
    url: canonicalUrl,
    publisher: {
      "@type": "Person",
      name: playlist.creator.name,
      ...(playlist.creator.avatar_url && { image: playlist.creator.avatar_url }),
    },
  };
}

/** schema.org/WebSite — nœud d'entité du site (nom, URL, langue, description)
 * pour la compréhension par les moteurs et les LLM.
 *
 * NB : le bloc `potentialAction`/`SearchAction` (Sitelinks Search Box) a été
 * RETIRÉ. Google a déprécié la Sitelinks Search Box le 21/11/2024 : l'élément
 * ne s'affiche plus dans les SERP, le Rich Results Test ne le met plus en
 * avant et le rapport Search Console a été supprimé. Le markup ne produisait
 * plus rien (dead weight) et son ancien JSDoc était trompeur. */
export function buildWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Gamestackr",
    url: SITE_URL,
    description: "Catalogue de jeux vidéo relié aux Let's Play / walkthroughs de creators YouTube.",
    inLanguage: "fr-FR",
  };
}

/** schema.org/Organization — l'entité éditrice Gamestackr (nom, URL, logo).
 * Renforce la reconnaissance d'entité dans le knowledge graph (Google + LLM)
 * et sert de `publisher` implicite du site. Émis sur la home à côté de
 * `buildWebSiteSchema`. */
export function buildOrganizationSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Gamestackr",
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.svg`,
  };
}

/** schema.org/FAQPage — bloc Q/R factuel d'une page (cf. `buildGameFAQ`).
 * Parmi les signaux les plus forts pour la citation par les LLM (« answer
 * engine »). Doit refléter une FAQ RÉELLEMENT visible sur la page (cohérence
 * exigée par Google + utile à l'IA). */
export function buildFAQPageSchema(items: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.question,
      acceptedAnswer: { "@type": "Answer", text: it.answer },
    })),
  };
}

/** schema.org/BreadcrumbList — donne aux bots la hiérarchie de navigation
 * (Accueil > Explorer > Cyberpunk 2077). Améliore l'affichage en SERP. */
export function buildBreadcrumbList(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

/** Convertit un nombre de secondes en ISO 8601 duration (PT1H30M45S). */
function secondsToISO8601(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  let out = "PT";
  if (h > 0) out += `${h}H`;
  if (m > 0) out += `${m}M`;
  if (s > 0 || (h === 0 && m === 0)) out += `${s}S`;
  return out;
}
