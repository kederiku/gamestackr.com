---
name: seo
description: SEO côté web (apps/web SSR à la demande, framework mode) et API (sitemap dynamique côté Django) — meta tags + OpenGraph + canonical via export meta + pageMeta, JSON-LD structured data, sitemap (apps/api/apps/catalogs/sitemap.py), robots.txt, slugs SEO-friendly, hubs taxonomies (maillage interne). À utiliser quand l'utilisateur dit "améliore le SEO", "ajoute des meta", "OpenGraph", "Twitter Card", "JSON-LD / schema.org", "sitemap", "canonical", "robots.txt", "audit SEO", "Lighthouse SEO score", "indexation Google".
---

# SEO du repo — web + API

`apps/web` est une app **SSR à la demande** (React Router 7 framework mode, `ssr: true`). Le HTML complet — titre, description, canonical, OG, JSON-LD — est servi par le serveur Node à chaque requête, visible des crawlers IA/Google/scrapers sociaux **sans exécution de JS**. Côté API, un sitemap dynamique Django + un maillage interne fort via pages hubs complètent le dispositif.

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `apps/web/src/lib/routeMeta.ts` | `pageMeta()` — construit les `MetaDescriptor[]` React Router (title + OG + canonical + JSON-LD) |
| `apps/web/src/root.tsx` | `meta()` export racine (defaults), `<html lang="fr">`, `<Meta />` / `<Links />` |
| `apps/web/src/routes.ts` | Routes hubs (`/genres`, `/franchises`, `/tags`, `/studios`, `/platforms`, `/age-ratings`) qui boostent le maillage |
| `apps/web/public/` | `robots.txt`, `favicon`, manifest |
| `apps/api/apps/catalogs/sitemap.py` | Sitemap dynamique Django (jeux, genres, franchises, etc.) |
| `apps/api/apps/catalogs/tests/test_sitemap.py` | Tests du sitemap — modèle de couverture |

## `pageMeta` — head d'une route

Toute route indexable doit exporter une fonction `meta` qui retourne `pageMeta(...)`.

```tsx
// src/routes/games.$slug.tsx
import { pageMeta } from "@/lib/routeMeta";
import type { Route } from "./+types/games.$slug";

export function meta({ data }: Route.MetaArgs) {
  const game = data?.game;
  if (!game) {
    return pageMeta({ title: "Jeu introuvable" });
  }
  return pageMeta({
    title: game.name,
    description: game.summary ?? "Catalogue de jeux et walkthroughs vidéo.",
    ogImage: game.cover_url,
    ogType: "article",                   // "website" | "article" | "video.other"
    canonical: canonicalUrl(`/games/${game.slug}`),   // import { canonicalUrl } from "@gamestackr/constants"
  });
}
```

Jamais de domaine hardcodé : `canonicalUrl(...)` (et `SITE_URL`) viennent de `@gamestackr/constants`.

`pageMeta` émet le tableau complet : title, description, og:title/description/image/type, twitter:card/title/description/image, canonical (`<link rel="canonical">`), `og:url`. Le `meta` export **remplace** entièrement le parent (pas de merge partiel) — `pageMeta` émet donc toujours l'ensemble.

Les defaults (si une route n'a pas de `meta` export) viennent du `meta()` dans `root.tsx`.

`<html lang="fr">` est défini dans `Layout` de `root.tsx` — ne pas redéfinir par route.

### Règles d'écriture des meta

| Champ | Longueur cible | Règle |
|---|---|---|
| `<title>` | 50-60 chars | Pattern `<Sujet> — Gamestackr`. Unique par page indexable. |
| `<meta name="description">` | 140-160 chars | Phrase active, contient le mot-clé principal. Pas de keyword stuffing. |
| `og:image` | 1200×630 px idéal | Cover du jeu en priorité. Fallback : OG par défaut (`/og-default.png`). |
| `og:type` | enum | `article` pour fiches éditoriales, `video.other` pour player, `website` ailleurs. |
| `canonical` | URL absolue | Construire via `canonicalUrl(path)` sur la base `SITE_URL` (`@gamestackr/constants`). Une seule URL canonique par contenu. Pour les pages avec filtres `?q=…`, canonical = URL sans params. |
| `noindex` | bool | `pageMeta({ noindex: true })` émet `robots: noindex, follow` — pour les pages perso/transactionnelles (favoris, profil…). |

## JSON-LD — structured data

`pageMeta` accepte un tableau `jsonLd` d'objets schema.org, émis en `<script type="application/ld+json">` dans le HTML SSR :

```tsx
import { buildVideoGameSchema, buildBreadcrumbList } from "@/lib/schemas";

const canonical = canonicalUrl(`/games/${game.slug}`);
return pageMeta({
  title: game.name,
  // ...
  canonical,
  jsonLd: [
    buildVideoGameSchema(game, canonical),   // 2e argument (canonicalUrl) obligatoire
    buildBreadcrumbList(breadcrumbItems),
  ],
});
```

Les helpers de construction sont dans `apps/web/src/lib/schemas.ts`. Ajouter un helper là-bas plutôt qu'inline dans la route.

Si un composant client doit émettre du JSON-LD dynamique (ex. contenu non disponible au loader), utiliser le composant `StructuredData` :

```tsx
import { StructuredData } from "@/components/StructuredData";

<StructuredData schema={{ "@context": "https://schema.org", "@type": "VideoObject", ... }} />
```

Schémas courants dans le repo :
- `VideoGame` — fiche jeu.
- `Person` — fiche créateur.
- `VideoObject` — player de playlist vidéo.
- `BreadcrumbList` — sur toutes les pages avec breadcrumbs.
- `WebSite` + `SearchAction` — sur la home (sitelinks search box Google).
- `Organization` — home.
- `FAQPage` — fiches jeu avec FAQ answer-engine.

**Tester** : https://search.google.com/test/rich-results (test officiel).

## Maillage interne — hubs taxonomies

`routes.ts` expose une page index + une page détail pour chaque taxonomy :

```
/genres       → liste tous les genres (1 lien par genre)
/genres/:slug → détail d'un genre (1 lien par jeu du genre + cross-links)
/franchises   /tags   /studios   /platforms   /age-ratings   → idem
```

**Pourquoi** : maillage interne dense = découverte rapide pour les bots. 1 page mère qui linke 50-500 pages filles. Si tu ajoutes une nouvelle taxonomy côté API, **dupliquer ce pattern** : `/<taxonomy>` + `/<taxonomy>/:slug` + ajouter au sitemap (cf. ci-dessous).

## Sitemap — Django

`apps/api/apps/catalogs/sitemap.py` est un **sitemap index** maison (pas `django.contrib.sitemaps`) : `/sitemap.xml` référence des sitemaps enfants `/sitemap-<section>-<page>.xml`, paginés à `SITEMAP_PAGE_SIZE = 45_000` URLs (spec sitemaps.org : 50 000 max/fichier). Servi par les vues `sitemap_index_view` / `sitemap_section_view`, caché en Redis 24 h (verrou anti-stampede) et **invalidé par signal** sur tout changement catalogs/streaming.

Une section = une entrée `_ModelSection` (arguments positionnels : name, changefreq, priority en `str`, queryset, build_path) dans le tuple `_MODEL_SECTIONS` :

```python
# apps/api/apps/catalogs/sitemap.py — pattern réel (extrait)
_MODEL_SECTIONS: tuple[_ModelSection, ...] = (
    _ModelSection("games", "weekly", "0.8", _games_qs, lambda g: f"/games/{g.slug}"),
    _ModelSection("creators", "weekly", "0.7", _creators_qs, lambda c: f"/creators/{c.slug}"),
    # ...
)
```

Quand tu ajoutes une nouvelle ressource SEO-indexable :
1. Écrire un helper queryset (ordonné par pk, filtré publié — calquer `_games_qs`).
2. Ajouter la `_ModelSection` au tuple `_MODEL_SECTIONS` de `apps/api/apps/catalogs/sitemap.py`.
3. Ajouter un test dans `apps/api/apps/catalogs/tests/test_sitemap.py` (suivre le pattern existant).

Vérifier en local : `curl http://localhost:8000/sitemap.xml | head -50` puis un enfant `curl http://localhost:8000/sitemap-games-1.xml | head`.

## robots.txt

Vit dans `apps/web/public/robots.txt`. À garder synchro avec :
- `Sitemap: https://gamestackr.com/sitemap.xml` (URL absolue).
- `Disallow:` pour les routes privées (`/profile`, `/login`) — le bloc explicite signale l'intention.

## Slugs SEO-friendly

Côté Django :
- `models.SlugField(unique=True)`.
- Génération via `slugify(name)` au save (cf. `apps/api/apps/catalogs/` pour les patterns).
- **Pas de bump silencieux de slug** : si on rename un jeu, ajouter une `RedirectModel` ou utiliser `django-simple-history` pour tracer l'ancien slug → 301 vers le nouveau (sinon SEO broken).

Côté web : `/games/<slug>` — pas d'ID, juste le slug. Lisible humain + bot.

## Lighthouse / Web Vitals SEO

```bash
make web-build && make web-preview
# Dans Chrome DevTools → Lighthouse → mobile + desktop
```

Cibles SEO :
- **Score ≥ 95** sur la section "SEO".
- **LCP < 2.5s**, **CLS < 0.1**, **INP < 200ms** (Core Web Vitals — facteur de ranking).
- `<html lang="fr">` correct (défini dans `root.tsx`).
- Pas d'images sans `alt` (sauf décoratives `alt=""`).
- Liens lisibles (texte d'ancre descriptif, pas "cliquez ici").

Pour la perf qui impacte le SEO → agent `performance-analyzer`.

## Anti-patterns SEO

- **Title identique sur 10 pages** → Google les regroupe ou les ignore. Chaque page indexable doit avoir un titre unique.
- **Canonical qui pointe vers une autre URL canonique** (chaîne) → Google s'y perd. Une seule étape.
- **`noindex`** appliqué sans raison à une page qu'on veut indexer.
- **OG image manquante** → preview LinkedIn/Twitter blanche, taux de clic divisé par 3.
- **Routes en `?q=…`** sans canonical vers la page sans param → contenu dupliqué.
- **Pages hubs sans liens internes** → bot ne descend pas, contenu pas découvert.
- **Slug en bas-de-casse vs majuscules** : Google considère URL case-sensitive sur le path. Garder kebab-case lowercase.
- **`<img>` lazy en plein écran initial** → LCP catastrophique. `loading="eager"` sur le hero image, `lazy` pour le reste.
- **Sitemap qui linke des URLs `404`** → décrédibilise tout le sitemap. Tester régulièrement.

## Tests

Côté API : `apps/api/apps/catalogs/tests/test_sitemap.py` couvre le sitemap. Calquer ce style si tu ajoutes une nouvelle sitemap section.

Côté web : les exports `meta` sont des fonctions **pures** → les tester directement, sans rendre la route. Pattern réel de `src/tests/routes/routes-meta.test.ts` :

```ts
// src/tests/routes/routes-meta.test.ts (extrait)
import { SITE_URL } from "@gamestackr/constants";
import { meta as platformsMeta } from "@/routes/platforms";

it("émet title + canonical sur /platforms", () => {
  const descriptors = platformsMeta({ data: fakeLoaderData } as never);
  expect(findTitle(descriptors)).toMatch(/plateformes/i);          // helper local du fichier
  expect(findCanonical(descriptors)).toBe(`${SITE_URL}/platforms`);
});
```

Pour tester le rendu d'une route complète (contenu, états), utiliser `renderRoute` de `src/tests/utils.tsx`.

## Enchaînement typique

1. `seo` (cette skill) — export meta + canonical + JSON-LD pour une nouvelle route éditoriale.
2. Agent `performance-analyzer` si Lighthouse score bas.
3. `add-design-token` si on a besoin de tokens pour les OG images générées (rare).
4. Côté API, si nouvelle ressource indexable : ajouter au sitemap + tests (skill `new-endpoint` puis modifier `apps/api/apps/catalogs/sitemap.py`).
