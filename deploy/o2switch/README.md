# Déploiement o2switch — guide opérationnel

Scripts de déploiement automatisés vers o2switch (hébergement mutualisé cPanel) :
- **`deploy.sh`** — API Django (`apps/api/`) → `api.gamestackr.com`
- **`deploy-web.sh`** — app web SSR (React Router 7 framework mode, `ssr:true`) servie par une app Node Passenger (`server.mjs`) → `gamestackr.com`

> Branche prod : `deploy/o2switch`. Tout part de là.

---

## TL;DR — déploiement quotidien

Une fois le setup cPanel fait (Phase 2 ci-dessous, **une seule fois**) :

```bash
cp deploy/o2switch/.env.deploy.example deploy/o2switch/.env.deploy
$EDITOR deploy/o2switch/.env.deploy        # remplir user / host / paths

# API Django (api.gamestackr.com)
make api-requirements                       # exporte requirements.txt depuis uv.lock
make deploy-api                             # rsync + ssh + migrate + collectstatic + restart

# Web SSR (app Node) (gamestackr.com)
make deploy-web                             # build SSR (react-router build) + bundle Node autonome (node_modules embarqué) + rsync + restart Passenger

# Validations à blanc :
make deploy-api ARGS=--dry-run
make deploy-web ARGS=--dry-run              # ou --skip-build pour réutiliser le build SSR existant
```

Les scripts ne touchent **pas** aux secrets (`DJANGO_SECRET_KEY`,
`DATABASE_URL`, etc.) : ils sont configurés une fois dans cPanel →
Setup Python App → Environment Variables.

`deploy.sh` **ne lance pas le seed** ni `createsuperuser` : ces étapes
restent manuelles (cf. § 3.2).

---

## Avant de commencer

- [ ] Compte o2switch actif, accès cPanel.
- [ ] Domaine `gamestackr.com` connecté (DNS pointant sur o2switch).
- [ ] Clé SSH publique sous la main (cPanel → *Sécurité → SSH Access*).

---

## Phase 2 — Setup cPanel (une seule fois)

### 1. Sous-domaine `api.gamestackr.com`

cPanel → *Domaines → Sous-domaines* :
- **Subdomain** : `api`
- **Domain** : `gamestackr.com`
- **Document Root** : `/home/<USER>/sites/api.gamestackr.com`

### 2. Domaine `gamestackr.com`

cPanel → *Domaines* (le domaine principal est déjà là) :
- Vérifier (ou ajuster) que **Document Root** = `/home/<USER>/sites/gamestackr.com/`.

### 3. Base MariaDB

cPanel → *Bases de données → MySQL Databases* :
- Créer la base : `<USER>_gamestackr` (le préfixe `<USER>_` est ajouté
  automatiquement par cPanel).
- Créer l'utilisateur : `<USER>_gs` avec un mot de passe long (ex.
  `python3 -c "import secrets; print(secrets.token_urlsafe(24))"`).
- Lui donner *ALL PRIVILEGES* sur `<USER>_gamestackr`.
- Notez bien : host = `localhost`, port = `3306`.

### 4. Setup Python App

cPanel → *Logiciels → Setup Python App → Create Application* :
- **Python version** : 3.11 (max disponible sur o2switch ; Django 5.2 LTS est compatible)
- **Application root** : `/home/<USER>/sites/api.gamestackr.com` (= doc root du sous-domaine, les deux sont confondus)
- **Application URL** : `api.gamestackr.com`
- **Application startup file** : `core/wsgi.py`
- **Application Entry point** : `application`
- **Passenger log file** : `/home/<USER>/logs/passenger.log`

Cliquer *Create*. cPanel crée :
- Un venv : `/home/<USER>/virtualenv/sites/api.gamestackr.com/3.11/`
- Un `passenger_wsgi.py` par défaut (`deploy.sh` le remplace au premier deploy).

### 5. Variables d'environnement (Setup Python App → *Environment variables*)

⚠️ Les noms de variables ne doivent PAS contenir d'espace. cPanel parse mal
sinon (ex. `DJANGO_ ALLOWED_HOSTS` avec un espace produit un nom tronqué et
la vraie variable n'est jamais settée → erreurs 400 *Disallowed Host*).

```
DJANGO_SETTINGS_MODULE   core.settings.production
DJANGO_DEBUG             False
DJANGO_SECRET_KEY        <générer 50+ chars : python3 -c "import secrets; print(secrets.token_urlsafe(50))">
DJANGO_ALLOWED_HOSTS     api.gamestackr.com
DATABASE_URL             mysql://<USER>_gs:<password>@localhost:3306/<USER>_gamestackr
REDIS_URL                unix://:<password>@/home/<USER>/.cpanel/redis/redis.sock?db=0
CORS_ALLOWED_ORIGINS     https://gamestackr.com,https://www.gamestackr.com
CSRF_TRUSTED_ORIGINS     https://gamestackr.com,https://www.gamestackr.com,https://api.gamestackr.com
YOUTUBE_API_KEY          <votre clé Google Cloud, ou laisser vide>
SENTRY_DSN               <DSN Sentry projet Django, ou laisser vide pour désactiver>
SENTRY_ENVIRONMENT       production
```

> **Redis** : utilisé pour le cache Django (DRF throttle storage cross-process,
> ETag store, sitemap, etc.). o2switch fournit Redis 8 avec **authentification
> par mot de passe**. Récupérer le password ET vérifier le mode (socket /
> port) dans cPanel → *Bases de données → Redis*.
>
> **o2switch utilise un socket Unix par défaut** (pas un port TCP). Le path est
> `/home/<USER>/.cpanel/redis/redis.sock` et le password est typiquement au
> format UUID.
>
> Format `REDIS_URL` :
> - **Socket Unix (défaut o2switch)** : `unix://:<password>@/home/<USER>/.cpanel/redis/redis.sock?db=0`
> - **Port TCP (rare sur o2switch, sur d'autres hébergeurs)** : `redis://:<password>@localhost:6379/0`
>
> Le `:` avant `<password>` est obligatoire (Redis < 6 n'a pas de username,
> juste un password). Si le password contient des caractères spéciaux
> (`@`, `:`, `/`, `?`, `#`, `+`, espace…), il faut **URL-encoder** :
>
> ```bash
> python3 -c "import urllib.parse; print(urllib.parse.quote('PASSWORD_BRUT', safe=''))"
> ```
>
> Format UUID (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`) → pas d'encoding requis,
> les hex et `-` sont déjà URL-safe.
>
> Tester depuis SSH :
> ```bash
> /opt/redis-8/src/redis-cli -s /home/<USER>/.cpanel/redis/redis.sock -a 'TON_PASSWORD' ping
> # → PONG si OK, NOAUTH si auth échoue
> ```

### 6. AutoSSL

cPanel → *Sécurité → SSL/TLS Status* :
- Cocher `gamestackr.com`, `www.gamestackr.com`, `api.gamestackr.com`.
- *Run AutoSSL* → attendre 1-2 min, vérifier qu'un cert Let's Encrypt
  est délivré.

### 7. SSH (recommandé)

cPanel → *Sécurité → SSH Access → Manage SSH Keys* :
- *Import key* → coller votre clé publique → *Authorize*.
- Noter le hostname et le port SSH (souvent `22`, parfois `2222`).

---

## Phase 3 — Déploiement de l'API (`make deploy-api`)

```bash
make api-requirements   # exporte apps/api/requirements.txt depuis uv.lock
make deploy-api
```

Le script (`deploy/o2switch/deploy.sh`) fait :

1. **rsync** `apps/api/` → `$O2SWITCH_PATH/` (en excluant `.env`, `.venv/`,
   caches, `media/`, `staticfiles/`, et les fichiers gérés par les steps
   suivants : `.htaccess`, `passenger_wsgi.py`).
2. **génère `passenger_wsgi.py`** côté serveur avec `$O2SWITCH_PATH` interpolé.
3. **met à jour `.htaccess`** entre marqueurs `# BEGIN/END gamestackr-deploy`
   (préserve le bloc cPanel `# BEGIN passenger_app`) **et écrit
   `media/.htaccess`** (le dossier `media/` est exclu du rsync, donc géré ici) :
   headers de sécurité sur les uploads — `Content-Disposition: attachment` +
   CSP `default-src 'none'` sur les `.svg` (non sanitisés côté Django, cf.
   `apps/catalogs/validators.py` — un SVG malveillant se télécharge au lieu de
   s'exécuter, les `<img src=…>` restent fonctionnels) et
   `X-Content-Type-Options: nosniff` sur tout le dossier.
4. **`pip install` + `migrate` + `collectstatic`** via `ssh -t` (pseudo-TTY
   pour que `.bashrc` auto-active le venv et expose les env vars cPanel).
5. **`touch tmp/restart.txt`** → restart Passenger gracieux.
6. **smoke test** : `curl https://api.gamestackr.com/v1/schema/`.

### 3.1 — Premier déploiement uniquement

Après le premier `make deploy-api` réussi, créer manuellement le superuser
(commande interactive, intentionnellement hors du script) :

```bash
ssh dece4208@<host>
cd ~/sites/api.gamestackr.com
~/virtualenv/sites/api.gamestackr.com/3.11/bin/python manage.py createsuperuser
```

### 3.2 — Seed du catalogue (optionnel)

```bash
ssh dece4208@<host>
cd ~/sites/api.gamestackr.com
~/virtualenv/sites/api.gamestackr.com/3.11/bin/python manage.py seed_catalog
# 175 jeux + 28 genres + 90 franchises
```

---

## Phase 4 — Déploiement du Web (`make deploy-web`)

```bash
make deploy-web
```

Le script (`deploy/o2switch/deploy-web.sh`) fait :

1. **Build SSR** : `pnpm --filter web build` (`react-router build`, `ssr:true`) →
   `build/server/index.js` (handler SSR) + `build/client/` (assets). `VITE_API_URL`
   figée dans le bundle.
2. **Bundle Node autonome** : `build/` + `server.mjs` + `package.json` épuré (deps
   npm seules, versions pinnées) + **`node_modules` embarqué** (`npm install
   --omit=dev`). Les packages `@gamestackr/*` sont bundlés dans `build/server` — pas
   dans `node_modules`.
3. **rsync** du bundle → `Application root` de l'app Node cPanel. Sont **exclus** :
   `.htaccess`, `tmp/`, `.well-known/`, `.env` (gérés par cPanel/Passenger). Aucune
   copie de `htaccess-web` (obsolète en SSR — le routing est assuré par
   `server.mjs`/Passenger).
4. **Restart Passenger** : `touch <app root>/tmp/restart.txt`.
5. **Smoke test** : `curl https://gamestackr.com/`.

> Cf. [`README-web-ssr.md`](README-web-ssr.md) pour la mise en place cPanel (Setup
> Node.js App, `RENDER_BYPASS_TOKEN`) et les vérifications post-deploy.

Pour itérer plus vite sans rebuild :

```bash
make deploy-web ARGS=--skip-build   # réutilise build/ existant, re-bundle + rsync + restart
```

---

## Phase 5 — Cron jobs (cPanel → *Avancé → Cron Jobs*)

### Backup BDD quotidien

```cron
0 3 * * *  mysqldump --single-transaction -u <USER>_gs -p'<password>' <USER>_gamestackr | gzip > ~/backups/db-$(date +\%F).sql.gz
```

(Avant : `mkdir -p ~/backups` et penser à purger après N jours.)

### Purge des tokens JWT expirés

```cron
0 * * * *  /home/<USER>/virtualenv/sites/api.gamestackr.com/3.11/bin/python /home/<USER>/sites/api.gamestackr.com/manage.py flushexpiredtokens
```

(Pré-requis : `DJANGO_SETTINGS_MODULE` doit être disponible — cPanel
injecte les env vars Setup Python App pour les crons sur la même app.)

### Nettoyage RGPD (minimisation des données)

```cron
# Sessions admin Django expirées (quotidien).
30 3 * * *  /home/<USER>/virtualenv/sites/api.gamestackr.com/3.11/bin/python /home/<USER>/sites/api.gamestackr.com/manage.py clearsessions
# Comptes jamais vérifiés (double opt-in non confirmé) > 7 jours (quotidien).
45 3 * * *  /home/<USER>/virtualenv/sites/api.gamestackr.com/3.11/bin/python /home/<USER>/sites/api.gamestackr.com/manage.py purge_unverified_accounts
```

(`purge_unverified_accounts` supprime uniquement les comptes `is_active=False`
plus vieux que `--days` jours — cf. `docs/legal/retention-policy.md`.)

---

## Phase 6 — Checklist finale

- [ ] `https://gamestackr.com` → HTML SSR rendu (title + JSON-LD présents sans JS).
- [ ] Refresh sur route profonde → page rendue serveur, pas 404 (routing géré par `server.mjs`/Passenger).
- [ ] `https://api.gamestackr.com/v1/docs/` → Swagger.
- [ ] `https://api.gamestackr.com/static/admin/css/base.css` → 200.
- [ ] Login web → cookie posé → `/v1/me/` 200.
- [ ] Pas d'erreur CORS dans la console navigateur.
- [ ] `~/logs/passenger.log` sans tracebacks.
- [ ] Backup cron a tourné au moins une fois (vérifier `~/backups/`).

---

## Rollback

Travail isolé sur la branche `deploy/o2switch`. Pour revenir :
- **Code** : redéployer depuis `main` (`git checkout main && make deploy-api`).
- **BDD** : restaurer un dump quotidien :
  ```bash
  gunzip < ~/backups/db-YYYY-MM-DD.sql.gz | mysql -u <USER>_gs -p <USER>_gamestackr
  ```
- **App** : *Stop App* dans cPanel → Setup Python App.
