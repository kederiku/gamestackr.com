# Déploiement web SSR sur o2switch (app Node / Passenger)

> La web app est passée de **SPA statique** à **SSR à la demande** (`ssr: true`).
> Elle se déploie désormais comme une **app Node** (Passenger), au lieu de
> simples fichiers statiques. Ce guide décrit la mise en place **une fois** côté
> cPanel, puis le cycle de déploiement.
>
> ⚠️ Cette procédure n'a pas pu être validée automatiquement (pas d'accès
> o2switch depuis le repo) — déroule-la une première fois à la main et ajuste si
> besoin, puis le script `deploy-web.sh` automatisera les déploiements suivants.

## Pourquoi SSR

Le prerender SSG au build fetchait ~700× l'API publique (throttle anon 60/min)
→ 429 en masse + build long/fragile, et le contenu était figé jusqu'au prochain
build. Le SSR rend chaque page **à la requête** : toujours frais, nouveaux jeux
visibles immédiatement, et un **cache serveur** + l'**exemption de throttle**
(token first-party) bornent la charge API.

## 1. Mise en place cPanel (une seule fois)

1. **Setup Node.js App** (cPanel → « Setup Node.js App ») :
   - **Node version** : 20+ (idéalement la même que `engines.node`).
   - **Application mode** : Production.
   - **Application root** : ex. `sites/gamestackr-web` (dossier de l'app Node ;
     distinct du docroot de l'API).
   - **Application URL** : `gamestackr.com` (le domaine web).
   - **Application startup file** : `server.mjs`.
   - Créer → cPanel génère un `.htaccess` Passenger + un `tmp/restart.txt`.

2. **Variables d'environnement** de l'app Node (dans le même écran cPanel) :
   - `NODE_ENV = production`
   - `RENDER_BYPASS_TOKEN = <secret fort>` — **doit être identique** à la var
     `RENDER_BYPASS_TOKEN` de l'app **API** (Django). C'est ce qui exempte le
     serveur SSR du throttle. Génère-le : `openssl rand -hex 32`.
   - (`VITE_API_URL` n'est **pas** nécessaire à l'exécution : elle est figée dans
     le bundle au build. Voir `O2SWITCH_WEB_API_URL` dans `.env.deploy`.)

3. **Côté API (Django)** : ajoute la **même** `RENDER_BYPASS_TOKEN` à l'env de
   l'app API, puis `make deploy-api` (ou redémarre Passenger API). Sans ça,
   l'exemption est inactive (le serveur SSR serait throttlé sur un gros crawl).

## 2. Cycle de déploiement

```bash
make deploy-web            # build SSR + bundle + rsync + restart Passenger
make deploy-web ARGS=--dry-run
```

Le script `deploy/o2switch/deploy-web.sh` :
1. `pnpm --filter web build` (avec `VITE_API_URL=$O2SWITCH_WEB_API_URL`) →
   `build/server/` + `build/client/`.
2. `pnpm --filter web deploy --prod` → bundle Node autonome (node_modules
   dé-hoistés) ; on y ajoute `build/` + `server.mjs` + `package.json`.
3. `rsync` du bundle → `Application root` de l'app Node.
4. Restart Passenger : `touch <app root>/tmp/restart.txt`.

## 3. Vérification post-deploy

```bash
# HTML réel rendu côté serveur (comme un crawler, sans JS) :
curl -sA GPTBot https://gamestackr.com/games/<un-slug> | grep -E '<title>|application/ld\+json' | head

# Le serveur SSR n'est PAS throttlé (token) — un petit burst doit rester 200 :
for i in $(seq 1 5); do curl -s -o /dev/null -w "%{http_code} " https://gamestackr.com/games/<slug>; done
```

Attendu : `<title>` réel + JSON-LD (`VideoGame`, `FAQPage`, `BreadcrumbList`) +
le contenu dans le HTML. Google Rich Results Test sur une URL jeu pour confirmer.

## Notes

- **`htaccess-web`** (ancien `.htaccess` SPA) est **obsolète** pour le web SSR :
  c'est cPanel/Passenger qui gère le routing de l'app Node. Conservé dans le repo
  pour référence/historique uniquement.
- **Sitemap / robots** : inchangés (sitemap dynamique servi par l'API, robots.txt
  servi en statique par `server.mjs` depuis `build/client/`).
- **Cache** : `src/lib/routeData.ts` cache les réponses API en mémoire (TTL 5 min)
  côté serveur ; pour un cache HTTP partagé (CDN), ajouter un `Cache-Control`
  (`headers` export des routes) si un CDN est mis devant.
