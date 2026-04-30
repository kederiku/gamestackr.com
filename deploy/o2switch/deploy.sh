#!/usr/bin/env bash
# =============================================================================
# Déploiement automatisé apps/api → o2switch.
#
# Usage :
#   bash deploy/o2switch/deploy.sh              # vrai déploiement
#   bash deploy/o2switch/deploy.sh --dry-run    # rsync -n + skip ssh modifs
#
# Config : deploy/o2switch/.env.deploy (cf. .env.deploy.example).
# Pré-requis cPanel : cf. deploy/o2switch/README.md.
# =============================================================================

set -euo pipefail

# ----- Localisation du repo (le script peut être appelé d'où on veut) --------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
API_DIR="$REPO_ROOT/apps/api"

# ----- Couleurs (skippées si pas de TTY) -------------------------------------
if [[ -t 1 ]]; then
    BOLD=$'\033[1m'; DIM=$'\033[2m'; RED=$'\033[31m'
    GREEN=$'\033[32m'; YELLOW=$'\033[33m'; BLUE=$'\033[34m'; RESET=$'\033[0m'
else
    BOLD=""; DIM=""; RED=""; GREEN=""; YELLOW=""; BLUE=""; RESET=""
fi

log()  { printf "%s→%s %s\n" "$BLUE" "$RESET" "$*"; }
warn() { printf "%s⚠%s %s\n" "$YELLOW" "$RESET" "$*"; }
err()  { printf "%s✗%s %s\n" "$RED" "$RESET" "$*" >&2; }
ok()   { printf "%s✓%s %s\n" "$GREEN" "$RESET" "$*"; }

# ----- Parse args ------------------------------------------------------------
DRY_RUN=0
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n) DRY_RUN=1 ;;
        --help|-h)
            sed -n '3,10p' "$0" | sed 's/^# \?//'
            exit 0
            ;;
        *)
            err "argument inconnu : $arg"
            err "options : --dry-run | --help"
            exit 2
            ;;
    esac
done

if [[ $DRY_RUN -eq 1 ]]; then
    warn "Mode --dry-run : rsync en preview, aucune commande ssh modifiante."
fi

# ----- Charger .env.deploy ---------------------------------------------------
ENV_FILE="$SCRIPT_DIR/.env.deploy"
if [[ ! -f "$ENV_FILE" ]]; then
    err "Fichier de config absent : $ENV_FILE"
    err "→ cp $SCRIPT_DIR/.env.deploy.example $ENV_FILE && \$EDITOR $ENV_FILE"
    exit 1
fi
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

# ----- Vérifs des vars requises ---------------------------------------------
require_var() {
    local name=$1
    if [[ -z "${!name:-}" ]]; then
        err "Variable manquante dans $ENV_FILE : $name"
        exit 1
    fi
}
require_var O2SWITCH_USER
require_var O2SWITCH_HOST
require_var O2SWITCH_PATH
require_var O2SWITCH_VENV
: "${O2SWITCH_PORT:=22}"

# ----- Construction des commandes ssh / rsync --------------------------------
SSH_OPTS=( -p "$O2SWITCH_PORT" -o StrictHostKeyChecking=accept-new )
RSYNC_SSH=( ssh -p "$O2SWITCH_PORT" -o StrictHostKeyChecking=accept-new )
if [[ -n "${O2SWITCH_SSH_KEY:-}" ]]; then
    SSH_OPTS+=( -i "$O2SWITCH_SSH_KEY" )
    RSYNC_SSH+=( -i "$O2SWITCH_SSH_KEY" )
fi
SSH_TARGET="$O2SWITCH_USER@$O2SWITCH_HOST"

ssh_run() {
    if [[ $DRY_RUN -eq 1 ]]; then
        printf "%s[dry-run]%s ssh %s : %s\n" "$DIM" "$RESET" "$SSH_TARGET" "$*"
    else
        ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "$@"
    fi
}

# ----- Pré-flight : requirements.txt présent et frais -----------------------
if [[ ! -f "$API_DIR/requirements.txt" ]]; then
    err "apps/api/requirements.txt absent. Lance : make api-requirements"
    exit 1
fi
if [[ "$API_DIR/uv.lock" -nt "$API_DIR/requirements.txt" ]]; then
    warn "uv.lock plus récent que requirements.txt — pense à : make api-requirements"
fi

# ----- 1. rsync du code ------------------------------------------------------
log "rsync ${BOLD}$API_DIR/${RESET} → ${BOLD}$SSH_TARGET:$O2SWITCH_PATH/${RESET}"

RSYNC_OPTS=(
    -av --delete
    --exclude=.venv/
    --exclude=__pycache__/
    --exclude='*.pyc'
    --exclude=.pytest_cache/
    --exclude=.ruff_cache/
    --exclude=.mypy_cache/
    --exclude=media/
    --exclude=staticfiles/
    --exclude=.env
    --exclude=htmlcov/
    --exclude=.coverage
    --exclude=Dockerfile
    --exclude=.dockerignore
    --exclude=.python-version
)
if [[ $DRY_RUN -eq 1 ]]; then
    RSYNC_OPTS+=( -n )
fi

rsync "${RSYNC_OPTS[@]}" \
    -e "${RSYNC_SSH[*]}" \
    "$API_DIR/" \
    "$SSH_TARGET:$O2SWITCH_PATH/"

# ----- 2. passenger_wsgi.py --------------------------------------------------
log "Génère passenger_wsgi.py (APP_DIR=$O2SWITCH_PATH)"

PASSENGER_WSGI=$(cat <<EOF
import os
import sys

APP_DIR = "$O2SWITCH_PATH"
if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings.production")

from core.wsgi import application  # noqa: E402, F401
EOF
)

if [[ $DRY_RUN -eq 1 ]]; then
    printf "%s[dry-run]%s écrirait dans %s/passenger_wsgi.py :\n%s\n" \
        "$DIM" "$RESET" "$O2SWITCH_PATH" "$PASSENGER_WSGI"
else
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" \
        "cat > '$O2SWITCH_PATH/passenger_wsgi.py'" <<<"$PASSENGER_WSGI"
fi

# ----- 3. Bloc géré dans .htaccess ------------------------------------------
log "Met à jour .htaccess (bloc gamestackr-deploy, préserve passenger_app)"

HTACCESS_BLOCK=$(cat <<'EOF'
# BEGIN gamestackr-deploy
RewriteEngine On

# Force HTTPS (AutoSSL doit être actif sur api.gamestackr.com).
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# /static/ et /media/ servis directement par Apache (Django collectstatic
# dépose dans staticfiles/). RewriteRule plutôt qu'Alias car Alias n'est pas
# autorisé en .htaccess sur shared hosting.
RewriteRule ^static/(.*)$ staticfiles/$1 [L]
RewriteRule ^media/(.*)$  media/$1       [L]

# Defense in depth : interdit l'accès direct au code source / configs /
# secrets, même si Passenger devait défaillir.
<FilesMatch "\.(py|pyc|toml|lock|md|sqlite3?)$">
    Require all denied
</FilesMatch>
<Files ".env">
    Require all denied
</Files>
# END gamestackr-deploy
EOF
)

# Heredoc d'install : crée le fichier s'il n'existe pas, supprime notre
# bloc précédent entre marqueurs (sans toucher au reste — notamment le bloc
# cPanel passenger_app), puis append le bloc à jour.
HTACCESS_INSTALL=$(cat <<EOF
set -e
HT='$O2SWITCH_PATH/.htaccess'
touch "\$HT"
# Strip ancien bloc managed (no-op si absent)
sed -i '/^# BEGIN gamestackr-deploy\$/,/^# END gamestackr-deploy\$/d' "\$HT"
# Append le bloc à jour
cat >> "\$HT" <<'GAMESTACKR_BLOCK_EOF'
$HTACCESS_BLOCK
GAMESTACKR_BLOCK_EOF
EOF
)

if [[ $DRY_RUN -eq 1 ]]; then
    printf "%s[dry-run]%s injecterait dans %s/.htaccess :\n%s\n" \
        "$DIM" "$RESET" "$O2SWITCH_PATH" "$HTACCESS_BLOCK"
else
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" bash -s <<<"$HTACCESS_INSTALL"
fi

# ----- 4. Install deps + migrate + collectstatic + restart -------------------
log "pip install / migrate / collectstatic / touch tmp/restart.txt"

REMOTE_SCRIPT=$(cat <<EOF
set -e
source '$O2SWITCH_VENV/bin/activate'
cd '$O2SWITCH_PATH'
pip install --upgrade pip --quiet
pip install -r requirements.txt --quiet
python manage.py migrate --noinput
python manage.py collectstatic --noinput
mkdir -p tmp
touch tmp/restart.txt
EOF
)

if [[ $DRY_RUN -eq 1 ]]; then
    printf "%s[dry-run]%s exécuterait sur le serveur :\n%s\n" \
        "$DIM" "$RESET" "$REMOTE_SCRIPT"
else
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" bash -s <<<"$REMOTE_SCRIPT"
fi

# ----- 5. Smoke test ---------------------------------------------------------
SMOKE_URL="${O2SWITCH_SMOKE_URL:-https://api.gamestackr.com/api/schema/}"
log "Smoke test : $SMOKE_URL"

# On laisse 5 secondes à Passenger pour redémarrer.
if [[ $DRY_RUN -eq 0 ]]; then
    sleep 5
fi

HTTP_CODE=$(curl -fsS -o /dev/null -w "%{http_code}" -m 15 "$SMOKE_URL" 2>/dev/null || echo "fail")

case "$HTTP_CODE" in
    200|301|302)
        ok "Smoke test OK ($HTTP_CODE) — déploiement terminé."
        ;;
    *)
        warn "Smoke test : code HTTP $HTTP_CODE."
        warn "Logs : ssh $SSH_TARGET 'tail -50 ~/logs/passenger.log'"
        # Pas un exit 1 — un dry-run renvoie souvent 'fail' si l'app n'existe
        # pas encore, et on ne veut pas faire échouer un re-deploy juste
        # parce que Passenger n'a pas fini de redémarrer.
        ;;
esac
