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

# ----- Localisation du repo --------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
API_DIR="$REPO_ROOT/apps/api"

TOTAL_STEPS=5
START_EPOCH=$SECONDS

# ----- Couleurs (skippées si pas de TTY) -------------------------------------
if [[ -t 1 ]]; then
    BOLD=$'\033[1m'; DIM=$'\033[2m'; RED=$'\033[31m'
    GREEN=$'\033[32m'; YELLOW=$'\033[33m'; BLUE=$'\033[34m'
    CYAN=$'\033[36m'; MAGENTA=$'\033[35m'; RESET=$'\033[0m'
else
    BOLD=""; DIM=""; RED=""; GREEN=""; YELLOW=""; BLUE=""
    CYAN=""; MAGENTA=""; RESET=""
fi

# ----- Helpers de log --------------------------------------------------------
banner() {
    local title="$1"
    local width=72
    printf '%s%s%s\n' "$CYAN" "$(printf '═%.0s' $(seq 1 $width))" "$RESET"
    printf '%s%s  %s%s\n' "$CYAN" "$BOLD" "$title" "$RESET"
    printf '%s%s%s\n' "$CYAN" "$(printf '═%.0s' $(seq 1 $width))" "$RESET"
}

step() {
    local n="$1"; shift
    local title="$*"
    local width=72
    local prefix
    prefix=$(printf '\n%s[%d/%d]%s %s%s%s ' \
        "$MAGENTA" "$n" "$TOTAL_STEPS" "$RESET" "$BOLD" "$title" "$RESET")
    # Calcul de la longueur visible du préfixe pour pad avec ─
    local visible="[${n}/${TOTAL_STEPS}] ${title} "
    local pad=$(( width - ${#visible} ))
    [[ $pad -lt 3 ]] && pad=3
    printf '%b%s%s%s\n' "$prefix" "$DIM" "$(printf '─%.0s' $(seq 1 $pad))" "$RESET"
}

# Sub-actions à l'intérieur d'un step.
sub()  { printf '  %s→%s %s\n' "$BLUE" "$RESET" "$*"; }
ok()   { printf '  %s✓%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '  %s⚠%s %s\n' "$YELLOW" "$RESET" "$*"; }
err()  { printf '  %s✗%s %s\n' "$RED" "$RESET" "$*" >&2; }
info() { printf '  %s%s%s\n' "$DIM" "$*" "$RESET"; }

# Préfixe la sortie d'une commande pour la rendre lisible visuellement.
indent_output() {
    sed "s/^/    ${DIM}│${RESET} /"
}

# Timer per-step (utilise bash $SECONDS).
step_start() { STEP_START=$SECONDS; }
step_end()   { printf '  %s✓%s terminé en %s%ds%s\n' \
    "$GREEN" "$RESET" "$DIM" $((SECONDS - STEP_START)) "$RESET"; }

# Trap d'erreur global pour info au lieu d'un dump bash.
on_err() {
    local rc=$?
    printf '\n%s════ ÉCHEC ════%s\n' "$RED$BOLD" "$RESET"
    err "Le script a échoué (code $rc) ligne $1."
    err "Étape en cours : ${CURRENT_STEP:-init}"
    exit "$rc"
}
trap 'on_err $LINENO' ERR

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

# ----- Banner + config recap -------------------------------------------------
CURRENT_STEP="init"
banner "Déploiement o2switch — gamestackr-api"

# Charger .env.deploy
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

# Vérifs des vars requises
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

SSH_TARGET="$O2SWITCH_USER@$O2SWITCH_HOST"

# Construction des commandes ssh / rsync
# ServerAliveInterval=30 : envoie un keepalive toutes les 30s pour
# détecter une connexion morte (sinon le script peut hang indéfiniment
# si le serveur stalle au milieu d'une commande longue).
SSH_OPTS=(
    -p "$O2SWITCH_PORT"
    -o StrictHostKeyChecking=accept-new
    -o ServerAliveInterval=30
    -o ServerAliveCountMax=3
)
RSYNC_SSH=(
    ssh
    -p "$O2SWITCH_PORT"
    -o StrictHostKeyChecking=accept-new
    -o ServerAliveInterval=30
    -o ServerAliveCountMax=3
)
if [[ -n "${O2SWITCH_SSH_KEY:-}" ]]; then
    SSH_OPTS+=( -i "$O2SWITCH_SSH_KEY" )
    RSYNC_SSH+=( -i "$O2SWITCH_SSH_KEY" )
fi

# Affiche la config
MODE_LABEL=$([[ $DRY_RUN -eq 1 ]] && echo "${YELLOW}DRY-RUN${RESET} (aucune modification distante)" || echo "${GREEN}DEPLOY${RESET}")
printf '\n  %sMode      :%s %b\n'  "$BOLD" "$RESET" "$MODE_LABEL"
printf '  %sCible SSH :%s %s@%s%s%s:%s\n' \
    "$BOLD" "$RESET" "$O2SWITCH_USER" "$BOLD" "$O2SWITCH_HOST" "$RESET" "$O2SWITCH_PORT"
printf '  %sPath      :%s %s\n'  "$BOLD" "$RESET" "$O2SWITCH_PATH"
printf '  %sVenv      :%s %s\n'  "$BOLD" "$RESET" "$O2SWITCH_VENV"
[[ -n "${O2SWITCH_SSH_KEY:-}" ]] && printf '  %sClé SSH   :%s %s\n' "$BOLD" "$RESET" "$O2SWITCH_SSH_KEY"

# ----- Pré-flight ------------------------------------------------------------
CURRENT_STEP="pre-flight"
printf '\n  %sPré-flight%s\n' "$DIM" "$RESET"

if [[ ! -f "$API_DIR/requirements.txt" ]]; then
    err "apps/api/requirements.txt absent. Lance : make api-requirements"
    exit 1
fi
REQ_LINES=$(wc -l < "$API_DIR/requirements.txt" | tr -d ' ')
REQ_MTIME=$(date -r "$API_DIR/requirements.txt" '+%Y-%m-%d %H:%M' 2>/dev/null \
    || stat -c '%y' "$API_DIR/requirements.txt" 2>/dev/null | cut -d. -f1)
ok "requirements.txt présent ($REQ_LINES lignes, modifié $REQ_MTIME)"

if [[ "$API_DIR/uv.lock" -nt "$API_DIR/requirements.txt" ]]; then
    warn "uv.lock plus récent que requirements.txt — pense à : ${BOLD}make api-requirements${RESET}"
fi

# Vérifie qu'on peut joindre le serveur (skip si dry-run pour éviter d'attendre).
if [[ $DRY_RUN -eq 0 ]]; then
    sub "Test de connexion SSH..."
    if ssh "${SSH_OPTS[@]}" -o ConnectTimeout=10 -o BatchMode=yes "$SSH_TARGET" 'echo ok' 2>&1 | indent_output; then
        ok "SSH OK ($SSH_TARGET)"
    else
        err "SSH indisponible. Vérifie host/port/clé dans $ENV_FILE."
        exit 1
    fi
fi

# =============================================================================
# Étape 1 — rsync du code
# =============================================================================
CURRENT_STEP="rsync"
step 1 "rsync apps/api/ → $SSH_TARGET:$O2SWITCH_PATH/"
step_start

RSYNC_OPTS=(
    -av --delete --human-readable --stats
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
    sub "rsync ${BOLD}--dry-run${RESET} (aucun fichier ne sera transféré)"
else
    sub "Synchronisation des fichiers (les changements détectés sont listés)"
fi

info "Exclusions : .venv, __pycache__, *.pyc, .pytest_cache, .ruff_cache,"
info "             media/, staticfiles/, .env, htmlcov/, Dockerfile, ..."

# Sortie rsync indentée pour rester visuellement dans le bloc step.
rsync "${RSYNC_OPTS[@]}" \
    -e "${RSYNC_SSH[*]}" \
    "$API_DIR/" \
    "$SSH_TARGET:$O2SWITCH_PATH/" 2>&1 | indent_output

step_end

# =============================================================================
# Étape 2 — passenger_wsgi.py
# =============================================================================
CURRENT_STEP="passenger_wsgi"
step 2 "Génération de passenger_wsgi.py"
step_start

sub "APP_DIR = $O2SWITCH_PATH"
sub "DJANGO_SETTINGS_MODULE = core.settings.production"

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
WSGI_BYTES=$(printf '%s' "$PASSENGER_WSGI" | wc -c | tr -d ' ')
sub "Taille générée : ${WSGI_BYTES} octets"

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] contenu qui serait écrit dans $O2SWITCH_PATH/passenger_wsgi.py :"
    printf '%s\n' "$PASSENGER_WSGI" | indent_output
else
    sub "Upload via SSH..."
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" \
        "cat > '$O2SWITCH_PATH/passenger_wsgi.py' && \
         echo '   wsgi:size=$(stat -c%s "$O2SWITCH_PATH/passenger_wsgi.py" 2>/dev/null || \
                              stat -f%z "$O2SWITCH_PATH/passenger_wsgi.py" 2>/dev/null || echo ?)'" \
        <<<"$PASSENGER_WSGI" 2>&1 | indent_output
    ok "passenger_wsgi.py écrit (${WSGI_BYTES} octets)"
fi

step_end

# =============================================================================
# Étape 3 — bloc géré dans .htaccess
# =============================================================================
CURRENT_STEP="htaccess"
step 3 "Mise à jour du .htaccess (bloc gamestackr-deploy)"
step_start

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

# Heredoc qui :
# 1. crée .htaccess si absent
# 2. détecte le bloc cPanel passenger_app et le bloc gamestackr-deploy existants
# 3. supprime notre ancien bloc managed
# 4. append le bloc à jour
HTACCESS_INSTALL=$(cat <<EOF
set -e
HT='$O2SWITCH_PATH/.htaccess'

if [[ -f "\$HT" ]]; then
    echo "→ .htaccess existe déjà (\$(wc -c < "\$HT" | tr -d ' ') octets)"
else
    echo "→ .htaccess n'existe pas, création"
    touch "\$HT"
fi

if grep -q '^# BEGIN passenger_app' "\$HT" 2>/dev/null; then
    echo "→ Bloc cPanel passenger_app détecté : préservé"
else
    echo "→ Aucun bloc passenger_app trouvé (cPanel l'ajoutera lors du restart de l'app)"
fi

if grep -q '^# BEGIN gamestackr-deploy' "\$HT" 2>/dev/null; then
    echo "→ Ancien bloc gamestackr-deploy : remplacé"
else
    echo "→ Premier ajout du bloc gamestackr-deploy"
fi

# Strip ancien bloc managed (no-op si absent)
sed -i '/^# BEGIN gamestackr-deploy\$/,/^# END gamestackr-deploy\$/d' "\$HT"

# Append le bloc à jour
cat >> "\$HT" <<'GAMESTACKR_BLOCK_EOF'
$HTACCESS_BLOCK
GAMESTACKR_BLOCK_EOF

echo "→ Taille finale : \$(wc -c < "\$HT" | tr -d ' ') octets, \$(wc -l < "\$HT" | tr -d ' ') lignes"
EOF
)

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] bloc qui serait injecté dans $O2SWITCH_PATH/.htaccess :"
    printf '%s\n' "$HTACCESS_BLOCK" | indent_output
else
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" bash -s <<<"$HTACCESS_INSTALL" 2>&1 | indent_output
fi

step_end

# =============================================================================
# Étape 4 — install deps + migrate + collectstatic + restart Passenger
# =============================================================================
CURRENT_STEP="remote-build"
step 4 "Install pip + migrate + collectstatic + restart"
step_start

REMOTE_SCRIPT=$(cat <<EOF
set -e

# On évite \`source venv/bin/activate\` car sur cPanel l'activate est
# customisé et hang en SSH non-interactif (PS1, cd auto, etc.). On utilise
# les binaires du venv directement, et on s'appuie sur \`bash --login\`
# (cf. invocation côté local) pour charger les env vars cPanel via
# ~/.bash_profile (DATABASE_URL, DJANGO_SECRET_KEY, etc., injectées par
# Setup Python App au login).
PYTHON='$O2SWITCH_VENV/bin/python'
PIP='$O2SWITCH_VENV/bin/pip'

if [[ ! -x "\$PYTHON" ]]; then
    echo "✗ Binaire Python introuvable : \$PYTHON" >&2
    echo "  → Vérifie O2SWITCH_VENV dans .env.deploy (chemin affiché dans cPanel" >&2
    echo "    Setup Python App, section 'Enter the virtual environment')." >&2
    exit 1
fi

echo "→ Python : \$("\$PYTHON" --version)"
echo "→ pip    : \$("\$PIP" --version | cut -d' ' -f1-2)"

# Diagnostic env vars (DATABASE_URL masqué : on ne logue que la base+host).
echo "→ DJANGO_SETTINGS_MODULE = \${DJANGO_SETTINGS_MODULE:-<non défini>}"
if [[ -n "\${DATABASE_URL:-}" ]]; then
    # mysql://user:pass@host:port/db → masque user:pass
    echo "→ DATABASE_URL = \$(echo "\$DATABASE_URL" | sed 's|//[^@]*@|//<masked>@|')"
else
    echo "⚠ DATABASE_URL non défini dans l'environnement SSH."
    echo "  → migrations/collectstatic vont utiliser le .env du dossier app si présent,"
    echo "    sinon échouer. Cf. README pour configurer les env vars."
fi

cd '$O2SWITCH_PATH'
echo "→ cwd    : \$(pwd)"

echo ""
echo "──── pip install --upgrade pip ────"
"\$PIP" install --upgrade pip

echo ""
echo "──── pip install -r requirements.txt ────"
"\$PIP" install -r requirements.txt

echo ""
echo "──── manage.py migrate --noinput ────"
"\$PYTHON" manage.py migrate --noinput

echo ""
echo "──── manage.py collectstatic --noinput ────"
"\$PYTHON" manage.py collectstatic --noinput --verbosity=1

echo ""
echo "──── touch tmp/restart.txt (graceful Passenger restart) ────"
mkdir -p tmp
touch tmp/restart.txt
echo "→ tmp/restart.txt mis à jour : \$(stat -c '%y' tmp/restart.txt 2>/dev/null || stat -f '%Sm' tmp/restart.txt)"
EOF
)

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] script qui serait exécuté en SSH (bash --login -s) :"
    printf '%s\n' "$REMOTE_SCRIPT" | indent_output
else
    # bash --login : charge ~/.bash_profile / ~/.bashrc, ce qui sur cPanel
    # exporte les env vars de Setup Python App (DATABASE_URL, etc.) sans
    # avoir à sourcer l'activate qui hang.
    ssh "${SSH_OPTS[@]}" "$SSH_TARGET" bash --login -s <<<"$REMOTE_SCRIPT" 2>&1 | indent_output
fi

step_end

# =============================================================================
# Étape 5 — smoke test HTTP
# =============================================================================
CURRENT_STEP="smoke-test"
step 5 "Smoke test HTTP"
step_start

SMOKE_URL="${O2SWITCH_SMOKE_URL:-https://api.gamestackr.com/api/schema/}"
sub "URL testée : $SMOKE_URL"

if [[ $DRY_RUN -eq 0 ]]; then
    sub "Pause de 5s pour laisser Passenger redémarrer..."
    sleep 5
fi

# curl -w extrait : code HTTP, latence totale, taille du body, type MIME.
CURL_OUT=$(curl -fsS -L -m 15 \
    -o /dev/null \
    -w 'http_code=%{http_code}\nlatency_ms=%{time_total}\nsize_bytes=%{size_download}\ncontent_type=%{content_type}\nfinal_url=%{url_effective}\n' \
    "$SMOKE_URL" 2>&1) || CURL_OUT="http_code=fail
latency_ms=0
size_bytes=0
content_type=
final_url=$SMOKE_URL
error=$CURL_OUT"

# Affiche la réponse curl indentée.
printf '%s\n' "$CURL_OUT" | indent_output

HTTP_CODE=$(printf '%s' "$CURL_OUT" | grep -E '^http_code=' | head -1 | cut -d= -f2)

case "$HTTP_CODE" in
    200|301|302)
        ok "Smoke test : HTTP $HTTP_CODE"
        ;;
    *)
        warn "Smoke test : HTTP ${HTTP_CODE:-?} (attendu 200/301/302)"
        warn "Logs Passenger : ssh ${SSH_OPTS[*]} $SSH_TARGET 'tail -50 ~/logs/passenger.log'"
        # Pas un exit 1 — si le DNS n'est pas encore propagé ou que c'est
        # un dry-run, le smoke test peut faillir sans que le deploy soit foutu.
        ;;
esac

step_end

# =============================================================================
# Récap final
# =============================================================================
TOTAL_ELAPSED=$((SECONDS - START_EPOCH))
printf '\n'
banner "Déploiement terminé en ${TOTAL_ELAPSED}s"
if [[ $DRY_RUN -eq 1 ]]; then
    printf '  %sMode dry-run : rien n%cest réellement modifié sur le serveur.%s\n' \
        "$YELLOW" 39 "$RESET"
else
    printf '  %sNext :%s tester manuellement\n' "$BOLD" "$RESET"
    printf '         curl -I %s\n' "$SMOKE_URL"
    printf '         curl -I https://api.gamestackr.com/api/docs/\n'
fi
printf '\n'
