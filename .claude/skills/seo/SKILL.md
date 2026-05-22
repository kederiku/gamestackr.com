---
name: seo
description: SEO côté web (apps/web SPA Vite) et API (sitemap dynamique côté Django) — meta tags + OpenGraph + canonical via useDocumentMeta, JSON-LD structured data, sitemap (apps/api/apps/catalogs/sitemap.py), robots.txt, slugs SEO-friendly, hubs taxonomies (maillage interne). À utiliser quand l'utilisateur dit "améliore le SEO", "ajoute des meta", "OpenGraph", "Twitter Card", "JSON-LD / schema.org", "sitemap", "canonical", "robots.txt", "audit SEO", "Lighthouse SEO score", "indexation Google".
---

# SEO du repo — web + API

Le projet est une SPA Vite **sans SSR**. Les bots modernes (Googlebot, Bingbot) exécutent du JS donc le client-side rendering est lisible, mais il faut **soigner les meta** (qui doivent exister dès le render), **les slugs**, et **côté API** un sitemap + maillage interne fort (les pages hubs `/genres/`, `/franchises/`, etc. existent pour ça).

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `apps/web/src/lib/useDocumentMeta.ts` | Hook qui set title + meta description + OG + canonical par route |
| `apps/web/index.html` | Title + meta par défaut au boot (avant React hydrate) |
| `apps/web/public/` | `robots.txt`, `favicon`, manifest |
| `apps/api/apps/catalogs/sitemap.py` | Sitemap dynamique Django (jeux, genres, franchises, etc.) |
| `apps/api/apps/catalogs/tests/test_sitemap.py` | Tests du sitemap — modèle de couverture |
| `apps/web/src/router.tsx` | Routes hubs (`/genres`, `/franchises`, `/tags`, `/studios`, `/platforms`, `/age-ratings`) qui boostent le maillage |

## `useDocumentMeta` — meta côté client

Hook centralisé. Toute route éditoriale **doit l'appeler**.

```tsx
import { useDocumentMeta } from "@/lib/useDocumentMeta";

useDocumentMeta({
  title: game?.name ? `${game.name} — Gamestackr` : "Gamestackr",
  description: game?.summary ?? "Catalogue de jeux et walkthroughs vidéo.",
  ogImage: game?.cover_url,
  ogType: "article",                              // "website" | "article" | "video.other"
  canonicalUrl: `https://gamestackr.com/games/${slug}`,
});
```

Le hook strippe automatiquement les params de tracking (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`) de la canonical URL.

### Règles d'écriture des meta

| Champ | Longueur cible | Règle |
|---|---|---|
| `<title>` | 50-60 chars | Pattern `<Sujet> — Gamestackr`. Unique par page indexable. |
| `<meta name="description">` | 140-160 chars | Une phrase active, contient le mot-clé principal. Pas de keyword stuffing. |
| `og:image` | 1200×630 px idéal | Cover du jeu en priorité. Fallback : OG par défaut de l'app. |
| `og:type` | enum | `article` pour fiches éditoriales (jeu, créateur), `video.other` pour player, `website` ailleurs. |
| `canonical` | URL absolue | **Une seule URL canonique par contenu** — sinon Google duplique. Pour les pages avec filtres `?q=…`, canonical = URL sans params. |

**Appel inconditionnel** : le hook doit être appelé à chaque render, jamais derrière un `if`. Si la donnée n'est pas chargée, fallback :

```tsx
useDocumentMeta({
  title: data?.name ? `${data.name} — Gamestackr` : "Gamestackr",
  // ...
});
```

## Maillage interne — hubs taxonomies

Le router expose une page index + une page détail pour chaque taxonomy :

```
/genres       → liste tous les genres (1 lien par genre)
/genres/:slug → détail d'un genre (1 lien par jeu du genre + cross-links)
/franchises   /tags   /studios   /platforms   /age-ratings   → idem
```

**Pourquoi** : maillage interne dense = découverte rapide pour les bots. 1 page mère qui linke 50-500 pages filles. Si tu ajoutes une nouvelle taxonomy côté API, **dupliquer ce pattern** : `/<taxonomy>` + `/<taxonomy>/:slug` + ajouter au sitemap (cf. ci-dessous).

## Sitemap — Django

`apps/api/apps/catalogs/sitemap.py` génère le XML servi à `/sitemap.xml`. Le pattern :

```python
# Pattern attendu (cf. fichier réel)
from django.contrib.sitemaps import Sitemap

class GameSitemap(Sitemap):
    changefreq = "weekly"
    priority = 0.7

    def items(self):
        return Game.objects.filter(is_published=True)

    def location(self, obj):
        return f"/games/{obj.slug}"

    def lastmod(self, obj):
        return obj.updated_at
```

Quand tu ajoutes une nouvelle ressource SEO-indexable :
1. Créer un `Sitemap` Django pour elle (slug + lastmod + changefreq).
2. L'ajouter au registry dans `apps/catalogs/sitemap.py`.
3. Ajouter un test dans `apps/catalogs/tests/test_sitemap.py` (suivre le pattern existant).

Vérifier en local : `curl http://localhost:8000/sitemap.xml | head -50`.

## robots.txt

Vit dans `apps/web/public/robots.txt`. À garder synchro avec :
- `Sitemap: https://gamestackr.com/sitemap.xml` (URL absolue).
- `Disallow:` pour les routes privées (`/profile`, `/login`, `/admin`) — bien que la SPA ne les indexe pas en pratique, le bloc explicite signale l'intention.

## JSON-LD — structured data

Pour les pages éditoriales lourdes (fiches jeu, créateur), un script JSON-LD `application/ld+json` enrichit le snippet Google.

Pattern à câbler dans un composant (ou ajouter au `useDocumentMeta` si on l'étend) :

```tsx
useEffect(() => {
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "VideoGame",
    "name": game.name,
    "description": game.summary,
    "image": game.cover_url,
    "genre": game.genres?.map(g => g.name),
    "datePublished": game.released_at,
    "publisher": game.publishers?.[0]?.name,
  });
  document.head.appendChild(script);
  return () => script.remove();
}, [game]);
```

Schémas utiles selon le type de page :
- `VideoGame` — fiche jeu.
- `Person` — fiche créateur.
- `VideoObject` — player de playlist vidéo.
- `BreadcrumbList` — sur toutes les pages avec breadcrumbs (le repo a un composant `Breadcrumbs`).
- `WebSite` + `SearchAction` — sur la home, pour activer la sitelinks search box Google.

**Tester** : copier le JSON dans https://search.google.com/test/rich-results (test officiel).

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
- `<html lang="fr">` correct (vérifier dans `index.html`).
- Pas d'images sans `alt` (sauf décoratives `alt=""`).
- Liens lisibles (pas "cliquez ici", privilégier le texte d'ancre descriptif).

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
- **`fetch` qui set un title async sans valeur par défaut** : le bot voit "Gamestackr" pendant le crawl, pas le titre du jeu. `useDocumentMeta` gère le fallback dès le premier render.

## Tests

Côté API : `apps/api/apps/catalogs/tests/test_sitemap.py` couvre le sitemap. Calquer ce style si tu ajoutes une nouvelle sitemap section.

Côté web : tester `useDocumentMeta` (hook) + tester qu'une page éditoriale set bien le bon title :

```tsx
// src/tests/routes/games.$slug.test.tsx
it("sets the document title from the game name", async () => {
  renderWithProviders(<GameDetailRoute />, { route: "/games/zelda-totk" });
  await screen.findByText(/tears of the kingdom/i);
  expect(document.title).toMatch(/tears of the kingdom/i);
});
```

## Enchaînement typique

1. `seo` (cette skill) — meta + canonical + JSON-LD pour une nouvelle route éditoriale.
2. Agent `performance-analyzer` si Lighthouse score bas.
3. `add-design-token` si on a besoin de tokens pour les OG images générées (rare).
4. Côté API, si nouvelle ressource indexable : ajouter au sitemap + tests (skill `new-endpoint` puis modifier `apps/api/apps/catalogs/sitemap.py`).
