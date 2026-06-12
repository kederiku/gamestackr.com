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
   `build/server/` + `build/client/`. Les packages workspace `@gamestackr/*`
   sont **bundlés** dans `build/server` (`ssr.noExternal` de `vite.config.ts`).
2. Bundle de prod = `build/` + `server.mjs` + **`server/`** (helpers runtime
   importés par `server.mjs` : micro-cache HTML + proxy sitemap dans
   `server/htmlCache.mjs` — sans ce dossier, l'app Node crashe au démarrage avec
   `ERR_MODULE_NOT_FOUND`) + un `package.json` **épuré** (deps npm seulement,
   versions **pinnées** = celles du build) + un **`node_modules` autonome**
   (`npm install --omit=dev`, arbre à plat donc rsyncable).
3. `rsync` → `Application root` de l'app Node (synchronise `node_modules` ;
   exclut seulement `.htaccess`, `tmp/`, `.well-known/`, `.env` — gérés par
   cPanel). Si un `node_modules` distant est un symlink nodevenv, il est retiré
   avant le rsync (sans toucher sa cible).
4. Restart Passenger : `touch <app root>/tmp/restart.txt`.

### Pourquoi on embarque `node_modules` (et pas « Run NPM Install »)

Le « Exécuter NPM Install » de cPanel s'est révélé **non fiable** (échecs
récurrents → l'app Passenger démarrait sans deps → `ERR_MODULE_NOT_FOUND:
@react-router/express`). On **embarque donc le `node_modules`** dans le bundle :
c'est **sûr** car toutes les deps de prod web sont du **pur JS** (aucun binaire
natif) → un `node_modules` installé sur la machine de build tourne tel quel sur
le Linux o2switch. Le `package.json` pinne les versions exactes du build.

**Conséquence : il n'y a PLUS de « Run NPM Install » à faire.** Chaque
`make deploy-web` rsync le `node_modules` à jour, puis restart Passenger. C'est
tout — même au 1er déploiement.

> ⚠️ Si on ajoute un jour une dépendance web avec un **binaire natif** (rare),
> ce schéma ne suffira plus (le binaire macOS ne tournera pas sur Linux) : il
> faudrait alors installer côté serveur. Vérifier avant d'ajouter une telle dep.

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

- **Startup file** : dans l'app Node cPanel, « Fichier de démarrage » doit être
  **`server.mjs`** (cPanel met `app.js` par défaut → à corriger).
- **`htaccess-web`** (ancien `.htaccess` SPA) est **obsolète** pour le web SSR :
  c'est cPanel/Passenger qui gère le routing de l'app Node. Conservé dans le repo
  pour référence/historique uniquement.
- **Sitemap** : généré par l'API Django sous forme de **sitemap index**
  (`/sitemap.xml`) + **enfants paginés** (`/sitemap-<section>-<page>.xml`, cf.
  `apps/api/apps/catalogs/sitemap.py`, paginé pour rester < 50k URLs/fichier). Comme
  tout passe par Passenger → `server.mjs`, c'est **`server.mjs` qui PROXIE**
  `gamestackr.com/sitemap*.xml` vers l'API (`SITEMAP_API_ORIGIN`, défaut
  `https://api.gamestackr.com`), en ajoutant `X-Render-Token` (exemption throttle).
  Résultat : index, enfants ET URLs de pages partagent le host `gamestackr.com`
  (zéro cross-host à vérifier en Search Console). robots.txt peut donc continuer à
  pointer `gamestackr.com/sitemap.xml`. ⚠️ Avant ce proxy, `gamestackr.com/sitemap.xml`
  renvoyait le HTML SSR (sitemap cassé) — vérifier après déploiement (cf. plus bas).
  L'ancien artefact Apache `htaccess-web` (règle de redirection) n'est PAS le chemin
  live ; conservé pour référence uniquement.
- **`RENDER_BYPASS_TOKEN`** : déjà présent dans les env vars cPanel de l'app Node
  (bloc `SetEnv` du `.htaccess` Passenger) — utilisé par le proxy sitemap ci-dessus
  ET partagé avec l'API. `robots.txt` reste servi en statique par `server.mjs` depuis
  `build/client/`.
- **Cache** : `src/lib/routeData.ts` cache les réponses API en mémoire (TTL 5 min)
  côté serveur ; pour un cache HTTP partagé (CDN), ajouter un `Cache-Control`
  (`headers` export des routes) si un CDN est mis devant.
