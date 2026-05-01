# Déploiement o2switch — guide opérationnel

Ce dossier contient les scripts de déploiement automatisés
(`deploy.sh` pour l'API Django, `deploy-web.sh` pour la SPA Vite) +
la checklist cPanel pour le setup initial.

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

# Web SPA (gamestackr.com)
make deploy-web                             # pnpm build + rsync vers $O2SWITCH_WEB_PATH

# Validations à blanc :
make deploy-api ARGS=--dry-run
make deploy-web ARGS=--dry-run              # ou --skip-build pour skip pnpm build
```

Le script API ne touche **pas** aux secrets (`DJANGO_SECRET_KEY`,
`DATABASE_URL`, etc.) : ils sont configurés une fois dans cPanel →
Setup Python App → Environment Variables.

Le script API **ne lance pas le seed** ni `createsuperuser` : ces étapes
restent manuelles (cf. § 3.4).

Le script web rebuilde la SPA avec `VITE_API_URL=$O2SWITCH_WEB_API_URL`
embarqué (par défaut `https://api.gamestackr.com`), copie le
`htaccess-web` dans `dist/` puis rsync. Pas de SSH command côté serveur,
juste du transfert de fichiers statiques.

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
- **Document Root** : `/home/<USER>/api.gamestackr.com` (laisser la
  proposition par défaut, en dehors de `public_html`).

### 2. Base MariaDB

cPanel → *Bases de données → MySQL Databases* :
- Créer la base : `<USER>_gamestackr` (le préfixe `<USER>_` est ajouté
  automatiquement par cPanel).
- Créer l'utilisateur : `<USER>_gs` avec un mot de passe long (ex.
  `python3 -c "import secrets; print(secrets.token_urlsafe(24))"`).
- Lui donner *ALL PRIVILEGES* sur `<USER>_gamestackr`.
- Notez bien : host = `localhost`, port = `3306`.

### 3. Setup Python App

cPanel → *Logiciels → Setup Python App → Create Application* :
- **Python version** : 3.11 (max disponible sur o2switch ; Django 5.2 LTS est compatible)
- **Application root** : `/home/<USER>/apps/gamestackr-api`
- **Application URL** : `api.gamestackr.com`
- **Application startup file** : `core/wsgi.py`
- **Application Entry point** : `application`
- **Passenger log file** : `/home/<USER>/logs/passenger.log`

Cliquer *Create*. cPanel crée :
- Un venv : `/home/<USER>/virtualenv/api.gamestackr.com/3.11/`
- Un `passenger_wsgi.py` par défaut dans le doc root du sous-domaine
  (qu'on remplacera, cf. Phase 3).

### 4. Variables d'environnement

Toujours dans Setup Python App, section *Environment variables*. Cliquer
*Add Variable* pour chacune :

```
DJANGO_SETTINGS_MODULE   core.settings.production
DJANGO_DEBUG             False
DJANGO_SECRET_KEY        <générer 50+ chars : python3 -c "import secrets; print(secrets.token_urlsafe(50))">
DJANGO_ALLOWED_HOSTS     api.gamestackr.com
DATABASE_URL             mysql://<USER>_gs:<password>@localhost:3306/<USER>_gamestackr
CORS_ALLOWED_ORIGINS     https://gamestackr.com,https://www.gamestackr.com
CSRF_TRUSTED_ORIGINS     https://gamestackr.com,https://www.gamestackr.com,https://api.gamestackr.com
YOUTUBE_API_KEY          <votre clé Google Cloud, ou laisser vide>
```

### 5. AutoSSL

cPanel → *Sécurité → SSL/TLS Status* :
- Cocher `gamestackr.com`, `www.gamestackr.com`, `api.gamestackr.com`.
- *Run AutoSSL* → attendre 1-2 min, vérifier qu'un cert Let's Encrypt
  est délivré.

### 6. SSH (optionnel mais recommandé)

cPanel → *Sécurité → SSH Access → Manage SSH Keys* :
- *Import key* → coller votre clé publique → *Authorize*.
- Noter le port SSH (souvent `2222` chez o2switch) et le hostname.

---

## Phase 3 — Déploiement de l'API

### 3.1 — En local : générer requirements.txt

`uv` n'est pas garanti sur o2switch, donc on convertit `uv.lock` en
`requirements.txt` (pip-compatible).

```bash
make api-requirements   # cible Makefile (cf. Phase 1)
# ou directement :
cd apps/api && uv export --no-dev --no-emit-project --frozen > requirements.txt
```

### 3.2 — Upload du code

**Option A : Git via SSH (recommandé pour itérer)**

```bash
ssh <USER>@<o2switch-host> -p 2222
cd ~
mkdir -p apps && cd apps
git clone --branch deploy/o2switch --depth 1 \
    https://github.com/kederiku/gamestackr.com.git tmp
mv tmp/apps/api gamestackr-api
mv tmp/apps/api/.env.example gamestackr-api/  # garder le template
rm -rf tmp
```

Pour les déploiements suivants : `cd ~/apps/gamestackr-api && git pull`.

**Option B : rsync depuis votre Mac**

```bash
rsync -av --delete \
  --exclude='.venv' --exclude='__pycache__' --exclude='*.pyc' \
  --exclude='.pytest_cache' --exclude='.ruff_cache' \
  --exclude='media/' --exclude='staticfiles/' --exclude='.env' \
  apps/api/ <USER>@<host>:apps/gamestackr-api/
```

Dans tous les cas, **uploader aussi `apps/api/requirements.txt`** généré
en 3.1.

### 3.3 — Installer les dépendances (en SSH)

```bash
ssh <USER>@<host> -p 2222

# Activer le venv créé par cPanel (chemin exact affiché dans
# Setup Python App → "Enter the virtual environment").
source /home/<USER>/virtualenv/api.gamestackr.com/3.11/bin/activate
cd ~/apps/gamestackr-api

pip install --upgrade pip
pip install -r requirements.txt
```

Le projet utilise **PyMySQL** (pure Python, pas de compilation requise)
plutôt que `mysqlclient` — c'est volontaire car o2switch en mutualisé
bloque l'exécution de `gcc`. Le shim `pymysql.install_as_MySQLdb()` dans
`core/__init__.py` fait croire à Django qu'il s'agit de mysqlclient,
zéro changement de configuration nécessaire côté Django.

### 3.4 — Préparer Django pour la prod

```bash
# (toujours dans le venv activé, cwd = ~/apps/gamestackr-api)

# Migrations.
python manage.py migrate --noinput

# Static files (Django les rassemble dans BASE_DIR/staticfiles/).
python manage.py collectstatic --noinput

# Superuser admin.
python manage.py createsuperuser

# Seed du catalogue (optionnel).
python manage.py seed_catalog
```

### 3.5 — Wirer Passenger

Remplacer le `passenger_wsgi.py` créé par cPanel par notre version :

```bash
# Depuis votre Mac :
scp -P 2222 deploy/o2switch/passenger_wsgi.py \
    <USER>@<host>:api.gamestackr.com/passenger_wsgi.py
```

**Puis éditer ce fichier sur le serveur** (via SSH `nano` ou cPanel File
Manager) pour remplacer `<USER>` par votre vrai username cPanel dans
`APP_DIR`.

### 3.6 — Configurer .htaccess pour static + media

```bash
scp -P 2222 deploy/o2switch/htaccess-api \
    <USER>@<host>:api.gamestackr.com/.htaccess
```

Idem, **éditer sur le serveur** pour remplacer `<USER>`. ⚠️ Si cPanel
a déjà ajouté un bloc `# BEGIN passenger_app ... # END passenger_app`
dans le `.htaccess`, **conserver ce bloc** et ajouter notre contenu
en-dessous.

### 3.7 — Restart + smoke test

cPanel → Setup Python App → *Restart*.

```bash
curl -I https://api.gamestackr.com/api/docs/
# Doit répondre 200 OK + Content-Type: text/html (Swagger UI)

curl https://api.gamestackr.com/api/schema/ | head -20
# Doit cracher du YAML / JSON OpenAPI sans 500
```

Si erreur : consulter `/home/<USER>/logs/passenger.log` ou activer le
debug mode temporairement (cf. plan, section debug Passenger).

---

## Phase 4 — Déploiement du Web (SPA Vite)

### 4.1 — Build local

```bash
cd apps/web
echo "VITE_API_URL=https://api.gamestackr.com" > .env.production.local
pnpm install
pnpm build   # sortie : apps/web/dist/
```

### 4.2 — Upload

```bash
rsync -av --delete apps/web/dist/ <USER>@<host>:public_html/
scp -P 2222 deploy/o2switch/htaccess-web <USER>@<host>:public_html/.htaccess
```

### 4.3 — Test

Ouvrir `https://gamestackr.com` :
- Page se charge sans erreur console.
- Naviguer vers une route profonde (ex. `/games/some-slug`), F5 → toujours
  l'app, pas de 404.
- Login → cookie httpOnly posé par `api.gamestackr.com`.
- DevTools → Network → vérifier que les requêtes XHR partent bien sur
  `https://api.gamestackr.com/api/...`.

---

## Phase 5 — Cron jobs (cPanel → Avancé → Cron Jobs)

### Backup BDD quotidien

```bash
0 3 * * *  mysqldump --single-transaction -u <USER>_gs -p'<password>' <USER>_gamestackr | gzip > ~/backups/db-$(date +\%F).sql.gz
```

(Avant : `mkdir -p ~/backups`. Penser à purger après N jours.)

### Purge des tokens JWT expirés

```bash
0 * * * *  /home/<USER>/virtualenv/api.gamestackr.com/3.11/bin/python /home/<USER>/apps/gamestackr-api/manage.py flushexpiredtokens
```

(Pré-requis : `DJANGO_SETTINGS_MODULE` doit être disponible — cPanel
injecte les env vars Setup Python App pour les crons sur même app.)

---

## Phase 6 — Checklist finale

- [ ] `https://gamestackr.com` → SPA charge.
- [ ] Refresh sur route profonde → SPA, pas 404.
- [ ] `https://api.gamestackr.com/api/docs/` → Swagger.
- [ ] `https://api.gamestackr.com/static/admin/css/base.css` → 200.
- [ ] Login web → cookie posé → `/api/auth/me/` 200.
- [ ] Pas d'erreur CORS dans la console navigateur.
- [ ] `~/logs/passenger.log` sans tracebacks.
- [ ] Backup cron a tourné au moins une fois (vérifier `~/backups/`).

---

## Rollback

Travail isolé sur la branche `deploy/o2switch`. Pour revenir :
- **Code** : `git checkout main` localement, ou redéployer depuis `main`
  sur o2switch.
- **BDD** : restaurer un dump : `gunzip < ~/backups/db-YYYY-MM-DD.sql.gz | mysql -u <USER>_gs -p <USER>_gamestackr`.
- **App** : *Stop App* dans Setup Python App.
