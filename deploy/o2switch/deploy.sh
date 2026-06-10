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

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
API_DIR="$REPO_ROOT/apps/api"

TOTAL_STEPS=6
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
    local visible="[${n}/${TOTAL_STEPS}] ${title} "
    local pad=$(( width - ${#visible} ))
    [[ $pad -lt 3 ]] && pad=3
    printf '\n%s[%d/%d]%s %s%s%s %s%s%s\n' \
        "$MAGENTA" "$n" "$TOTAL_STEPS" "$RESET" \
        "$BOLD" "$title" "$RESET" \
        "$DIM" "$(printf '─%.0s' $(seq 1 $pad))" "$RESET"
}

sub()  { printf '  %s→%s %s\n' "$BLUE" "$RESET" "$*"; }
ok()   { printf '  %s✓%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '  %s⚠%s %s\n' "$YELLOW" "$RESET" "$*"; }
err()  { printf '  %s✗%s %s\n' "$RED" "$RESET" "$*" >&2; }
info() { printf '  %s%s%s\n' "$DIM" "$*" "$RESET"; }

indent_output() { sed "s/^/    ${DIM}│${RESET} /"; }

step_start() { STEP_START=$SECONDS; }
step_end()   { printf '  %s✓%s terminé en %s%ds%s\n' \
    "$GREEN" "$RESET" "$DIM" $((SECONDS - STEP_START)) "$RESET"; }

CURRENT_STEP="init"
on_err() {
    local rc=$?
    printf '\n%s════ ÉCHEC ════%s\n' "$RED$BOLD" "$RESET"
    err "Le script a échoué (code $rc) ligne $1."
    err "Étape en cours : $CURRENT_STEP"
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

banner "Déploiement o2switch — gamestackr-api"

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

# ----- Helpers SSH -----------------------------------------------------------
# SSH_BASE : port + clé + ControlMaster (multiplexage).
#
# ControlMaster=auto + ControlPath + ControlPersist : toutes les
# invocations ssh/rsync du script passent par UNE SEULE connexion TCP.
# Premier appel = ouvre le master, suivants = réutilisent le socket.
# Avantages :
#   - 1 seule auth (rapide).
#   - Pas de rate-limit côté o2switch sur les connexions successives
#     (l'utilisateur a observé que ssh devient instable après plusieurs
#     connexions rapides).
#   - Plus de "Connection closed by remote host" entre 2 ssh calls.
#
# On garde PAS d'options "exotiques" (ServerAliveInterval,
# StrictHostKeyChecking=accept-new) : observé que o2switch ferme la
# connexion avec, marche sans.
CONTROL_PATH="${TMPDIR:-/tmp}/gamestackr-deploy-ssh-$$"
SSH_BASE=(
    ssh
    -p "$O2SWITCH_PORT"
    -o ControlMaster=auto
    -o "ControlPath=$CONTROL_PATH"
    -o ControlPersist=60
)
if [[ -n "${O2SWITCH_SSH_KEY:-}" ]]; then
    SSH_BASE+=( -i "$O2SWITCH_SSH_KEY" )
fi

# Nettoyage propre du socket master à la fin du script (sinon il traîne
# 60s puis se purge tout seul, mais on préfère être explicite).
cleanup_ssh_control() {
    if [[ -S "$CONTROL_PATH" ]]; then
        ssh -O exit -o "ControlPath=$CONTROL_PATH" \
            "$O2SWITCH_USER@$O2SWITCH_HOST" 2>/dev/null || true
    fi
}
trap cleanup_ssh_control EXIT

# ssh_simple : SSH non-interactif, pour file uploads / sed / cat.
# N'a pas besoin des env vars cPanel donc pas de TTY (sortie propre).
ssh_simple() {
    "${SSH_BASE[@]}" "$SSH_TARGET" "$@"
}

# ssh_tty : SSH avec pseudo-TTY (-t). Déclenche le comportement interactif
# côté serveur, donc .bashrc / .bash_profile sont lus comme dans une session
# manuelle, ce qui auto-active le venv et expose les env vars cPanel
# (DATABASE_URL, DJANGO_SECRET_KEY...). C'est exactement ce qui se passe
# quand l'utilisateur tape ces commandes lui-même en SSH.
ssh_tty() {
    "${SSH_BASE[@]}" -t "$SSH_TARGET" "$@"
}

# ----- Affichage de la config ------------------------------------------------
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

if [[ $DRY_RUN -eq 0 ]]; then
    sub "Test de connexion SSH..."
    # Note : les `-o` doivent être AVANT la cible, donc on bypass ssh_simple
    # ici (qui placerait la cible avant les options passées en arg).
    if "${SSH_BASE[@]}" -o ConnectTimeout=10 -o BatchMode=yes "$SSH_TARGET" 'echo ok' >/dev/null 2>&1; then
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

# Capture le SHA git court avant le rsync. Écrit dans `.release` qui est
# rsync vers le serveur, lu par core/settings/base.py au boot Sentry pour
# tagger automatiquement chaque event avec la release qui l'a introduit.
# Fallback "unknown" si on n'est pas dans un repo git (déploiement depuis
# une archive par ex.). Le fichier est gitignored (cf. .gitignore racine).
GIT_SHA=$(git -C "$REPO_ROOT" rev-parse --short HEAD 2>/dev/null || echo "unknown")
GIT_DIRTY=""
if git -C "$REPO_ROOT" diff --quiet HEAD 2>/dev/null; then
    :
else
    GIT_DIRTY="-dirty"
fi
echo "${GIT_SHA}${GIT_DIRTY}" > "$API_DIR/.release"
sub "Release tag : ${BOLD}${GIT_SHA}${GIT_DIRTY}${RESET} (écrit dans .release)"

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
    --exclude=tmp/
    --exclude=.env
    --exclude=htmlcov/
    --exclude=.coverage
    --exclude=Dockerfile
    --exclude=.dockerignore
    --exclude=.python-version
    # Fichiers managés par les steps 2/3 — surtout NE PAS les laisser
    # rsync --delete les supprimer (sinon le bloc cPanel passenger_app
    # du .htaccess saute, et l'app casse jusqu'au prochain step 3).
    --exclude=passenger_wsgi.py
    --exclude=.htaccess
)
[[ $DRY_RUN -eq 1 ]] && RSYNC_OPTS+=( -n )

if [[ $DRY_RUN -eq 1 ]]; then
    sub "rsync ${BOLD}--dry-run${RESET} (aucun fichier ne sera transféré)"
else
    sub "Synchronisation des fichiers"
fi
info "Exclusions : .venv, __pycache__, *.pyc, .pytest_cache, .ruff_cache,"
info "             media/, staticfiles/, .env, htmlcov/, Dockerfile, ..."

rsync "${RSYNC_OPTS[@]}" \
    -e "${SSH_BASE[*]}" \
    "$API_DIR/" \
    "$SSH_TARGET:$O2SWITCH_PATH/" 2>&1 | indent_output

step_end

# =============================================================================
# Étape 2 — passenger_wsgi.py
# =============================================================================
CURRENT_STEP="passenger_wsgi"
step 2 "Génération de passenger_wsgi.py"
step_start

PASSENGER_WSGI="import os
import sys

APP_DIR = \"$O2SWITCH_PATH\"
if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)

os.environ.setdefault(\"DJANGO_SETTINGS_MODULE\", \"core.settings.production\")

from core.wsgi import application  # noqa: E402, F401"

WSGI_BYTES=${#PASSENGER_WSGI}
sub "APP_DIR = $O2SWITCH_PATH"
sub "DJANGO_SETTINGS_MODULE = core.settings.production"
sub "Taille générée : ${WSGI_BYTES} octets"

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] contenu qui serait écrit dans $O2SWITCH_PATH/passenger_wsgi.py :"
    printf '%s\n' "$PASSENGER_WSGI" | indent_output
else
    sub "Upload via SSH..."
    printf '%s\n' "$PASSENGER_WSGI" | ssh_simple "cat > '$O2SWITCH_PATH/passenger_wsgi.py'"
    ok "passenger_wsgi.py écrit"
fi

step_end

# =============================================================================
# Étape 3 — bloc managé dans .htaccess + media/.htaccess (headers sécurité SVG)
# =============================================================================
CURRENT_STEP="htaccess"
step 3 "Mise à jour du .htaccess (bloc gamestackr-deploy) + media/.htaccess"
step_start

HTACCESS_BLOCK="# BEGIN gamestackr-deploy
RewriteEngine On

# Force HTTPS (AutoSSL doit être actif sur api.gamestackr.com).
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# /static/ et /media/ servis directement par Apache (Django collectstatic
# dépose dans staticfiles/). RewriteRule plutôt qu'Alias car Alias n'est pas
# autorisé en .htaccess sur shared hosting.
RewriteRule ^static/(.*)\$ staticfiles/\$1 [L]
RewriteRule ^media/(.*)\$  media/\$1       [L]

# Anti-bot : bloque (403) au niveau Apache les paths admin classiques que les
# bots scannent en boucle (Django ne reçoit même pas la requête → économie
# CPU/mémoire Passenger + logs Sentry propres). Le vrai admin tourne sur un
# path obscur défini par DJANGO_ADMIN_URL côté Django (cf. core/settings/base.py
# et core/urls.py), JAMAIS référencé ici. \$ doit être échappé pour bash mais
# pas par Apache à la lecture du .htaccess.
RewriteRule ^admin/?(\$|/) - [F,L]
RewriteRule ^wp-admin/?(\$|/) - [F,L]
RewriteRule ^wp-login\\.php\$ - [F,L]
RewriteRule ^phpmyadmin/?(\$|/) - [F,L]
RewriteRule ^xmlrpc\\.php\$ - [F,L]

# Defense in depth : interdit l'accès direct au code source / configs.
<FilesMatch \"\\.(py|pyc|toml|lock|md|sqlite3?)\$\">
    Require all denied
</FilesMatch>
<Files \".env\">
    Require all denied
</Files>
# END gamestackr-deploy"

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] bloc qui serait injecté dans $O2SWITCH_PATH/.htaccess :"
    printf '%s\n' "$HTACCESS_BLOCK" | indent_output
else
    # UNE SEULE invocation ssh : touch + sed cleanup + cat >> + report.
    # Évite de multiplier les connexions (o2switch refuse parfois les
    # connexions SSH rapides successives).
    #
    # Le heredoc outer (<<EOF_SHELL non-quoté) interpole $O2SWITCH_PATH
    # et $HTACCESS_BLOCK ; on échappe \$HT, \$(...) etc. pour qu'ils
    # restent intacts pour le bash distant. Le heredoc inner
    # (<<'EOF_BLOCK' quoté) est passé tel quel au bash distant qui le
    # parse : son contenu (HTACCESS_BLOCK déjà interpolé localement)
    # est inséré littéralement dans le .htaccess, sans nouvelle expansion.
    sub "Cleanup ancien bloc + append du bloc à jour (1 seule connexion SSH)"
    ssh_simple bash 2>&1 <<EOF_SHELL | indent_output
set -e
HT='$O2SWITCH_PATH/.htaccess'
touch "\$HT"
sed -i '/^# BEGIN gamestackr-deploy\$/,/^# END gamestackr-deploy\$/d' "\$HT"
cat >> "\$HT" <<'EOF_BLOCK'
$HTACCESS_BLOCK
EOF_BLOCK
echo "→ Taille finale : \$(wc -c < "\$HT" | tr -d ' ') octets, \$(wc -l < "\$HT" | tr -d ' ') lignes"
EOF_SHELL
fi

# media/ est EXCLU du rsync (uploads persistants côté serveur) → le .htaccess
# du dossier media doit être écrit ici, comme passenger_wsgi.py. Le fichier
# est entièrement managé par le script (réécrit à chaque deploy).
#
# Pourquoi : les SVG uploadés (icônes age-rating, content descriptors, logos)
# ne sont PAS sanitisés côté Django (cf. apps/catalogs/validators.py — simple
# sniff `<svg`). Servis inline par Apache, un SVG contenant `<script>` /
# `onload=` s'exécuterait sur le domaine API = XSS stockée si un compte staff
# est compromis. Mitigation :
#   - `Content-Disposition: attachment` (SVG uniquement) : la navigation
#     directe télécharge au lieu d'exécuter ; les `<img src=…>` continuent
#     d'afficher les SVG (le header est ignoré pour les sous-ressources) ;
#   - `Content-Security-Policy: default-src 'none'` : neutralise tout script
#     si le SVG est malgré tout rendu en document ;
#   - `X-Content-Type-Options: nosniff` sur tout le dossier (defense in depth).
# Miroir dev : core/urls.py `_serve_media_with_cache` pose les mêmes headers.
MEDIA_HTACCESS=$(cat <<'EOF_MEDIA'
# Géré par deploy/o2switch/deploy.sh — réécrit à chaque déploiement, ne pas
# éditer à la main. Headers de sécurité pour les fichiers uploadés (les SVG
# ne sont pas sanitisés côté Django — cf. apps/catalogs/validators.py).
<IfModule mod_headers.c>
    Header set X-Content-Type-Options "nosniff"
</IfModule>
<FilesMatch "(?i)\.svg$">
    <IfModule mod_headers.c>
        Header set Content-Disposition "attachment"
        Header set Content-Security-Policy "default-src 'none'"
    </IfModule>
</FilesMatch>
EOF_MEDIA
)

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] contenu qui serait écrit dans $O2SWITCH_PATH/media/.htaccess :"
    printf '%s\n' "$MEDIA_HTACCESS" | indent_output
else
    sub "Upload media/.htaccess (headers sécurité SVG)..."
    printf '%s\n' "$MEDIA_HTACCESS" \
        | ssh_simple "mkdir -p '$O2SWITCH_PATH/media' && cat > '$O2SWITCH_PATH/media/.htaccess'"
    ok "media/.htaccess écrit"
fi

step_end

# =============================================================================
# Étape 4 — pip install + migrate + collectstatic + restart Passenger
#
# Une seule invocation ssh_tty (avec pseudo-TTY) qui chaîne toutes les
# commandes. Le -t fait que le shell remote charge .bash_profile / .bashrc
# comme dans une session interactive normale → auto-activate du venv,
# env vars cPanel exportées (DATABASE_URL, DJANGO_SECRET_KEY...). Aucun
# besoin de sourcer l'activate explicitement (il est sourcé par .bashrc),
# aucun besoin d'extraire les env vars (elles sont là).
# =============================================================================
CURRENT_STEP="remote-build"
step 4 "Install pip + migrate + collectstatic + restart"
step_start

REMOTE_CMD="set -e
cd '$O2SWITCH_PATH'
echo '→ cwd: '\$(pwd)
echo '→ Python: '\$('$O2SWITCH_VENV/bin/python' --version)
echo
echo '──── pip install --upgrade pip ────'
'$O2SWITCH_VENV/bin/pip' install --upgrade pip
echo
echo '──── pip install -r requirements.txt ────'
'$O2SWITCH_VENV/bin/pip' install -r requirements.txt
echo
echo '──── manage.py migrate --noinput ────'
'$O2SWITCH_VENV/bin/python' manage.py migrate --noinput
echo
echo '──── manage.py collectstatic --noinput ────'
'$O2SWITCH_VENV/bin/python' manage.py collectstatic --noinput --verbosity=1
echo
echo '──── touch tmp/restart.txt ────'
mkdir -p tmp && touch tmp/restart.txt
echo '→ tmp/restart.txt mis à jour'"

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] commande ssh -t qui serait exécutée :"
    printf '%s\n' "$REMOTE_CMD" | indent_output
else
    ssh_tty "$REMOTE_CMD" 2>&1 | indent_output
fi

step_end

# =============================================================================
# Étape 5 — smoke test HTTP
# =============================================================================
CURRENT_STEP="smoke-test"
step 5 "Smoke test HTTP"
step_start

SMOKE_URL="${O2SWITCH_SMOKE_URL:-https://api.gamestackr.com/v1/schema/}"
sub "URL testée : $SMOKE_URL"

if [[ $DRY_RUN -eq 0 ]]; then
    sub "Pause 5s pour laisser Passenger redémarrer..."
    sleep 5
fi

CURL_OUT=$(curl -fsS -L -m 15 \
    -o /dev/null \
    -w 'http_code=%{http_code}\nlatency_ms=%{time_total}\nsize_bytes=%{size_download}\ncontent_type=%{content_type}\nfinal_url=%{url_effective}\n' \
    "$SMOKE_URL" 2>&1) || CURL_OUT="http_code=fail
latency_ms=0
size_bytes=0
content_type=
final_url=$SMOKE_URL"

printf '%s\n' "$CURL_OUT" | indent_output

HTTP_CODE=$(printf '%s' "$CURL_OUT" | grep -E '^http_code=' | head -1 | cut -d= -f2)

case "$HTTP_CODE" in
    200|301|302) ok "Smoke test : HTTP $HTTP_CODE" ;;
    *)
        warn "Smoke test : HTTP ${HTTP_CODE:-?} (attendu 200/301/302)"
        warn "Logs Passenger : ssh $SSH_TARGET 'tail -50 ~/logs/passenger.log'"
        ;;
esac

step_end

# =============================================================================
# Étape 6 — readiness check (DB + cache Redis connectables ?)
# =============================================================================
# Hit l'endpoint `/readiness` (cf. core/health.py) qui fait un set+get sur le
# cache et un SELECT 1 sur la DB. On parse le JSON renvoyé pour afficher un
# résultat explicite : permet de spotter immédiatement un REDIS_URL mal
# configuré sans avoir à fouiller les logs Passenger.
# =============================================================================
CURRENT_STEP="readiness"
step 6 "Readiness check (DB + Redis)"
step_start

READINESS_URL="${O2SWITCH_READINESS_URL:-https://api.gamestackr.com/readiness}"
sub "URL : $READINESS_URL"

if [[ $DRY_RUN -eq 1 ]]; then
    info "[dry-run] curl $READINESS_URL"
else
    READINESS_BODY=$(curl -fsS -m 10 "$READINESS_URL" 2>/dev/null) \
        || READINESS_BODY='{"status":"unreachable","checks":{"database":"unreachable","cache":"unreachable"}}'

    printf '%s\n' "$READINESS_BODY" | indent_output

    DB_STATUS=$(printf '%s' "$READINESS_BODY" \
        | python3 -c "import sys,json
try:
    d=json.loads(sys.stdin.read())
    print(d.get('checks',{}).get('database','?'))
except Exception:
    print('parse_error')" 2>/dev/null || echo "parse_error")

    CACHE_STATUS=$(printf '%s' "$READINESS_BODY" \
        | python3 -c "import sys,json
try:
    d=json.loads(sys.stdin.read())
    print(d.get('checks',{}).get('cache','?'))
except Exception:
    print('parse_error')" 2>/dev/null || echo "parse_error")

    if [[ "$DB_STATUS" == "ok" ]]; then
        ok "DB connectable"
    else
        warn "DB problem : $DB_STATUS"
    fi

    if [[ "$CACHE_STATUS" == "ok" ]]; then
        ok "Cache Redis connectable"
    else
        warn "Cache Redis : $CACHE_STATUS"
        warn "→ vérifier REDIS_URL dans cPanel → Setup Python App → Environment Variables"
        warn "  Format socket : unix://:<password>@/home/<user>/.cpanel/redis/redis.sock?db=0"
        warn "  L'app fonctionne sans cache (fallback DB) mais avec une perf dégradée."
    fi
fi

step_end

# ----- Récap final -----------------------------------------------------------
TOTAL_ELAPSED=$((SECONDS - START_EPOCH))
printf '\n'
banner "Déploiement terminé en ${TOTAL_ELAPSED}s"
if [[ $DRY_RUN -eq 1 ]]; then
    printf '  %sMode dry-run : rien n%cest réellement modifié sur le serveur.%s\n' \
        "$YELLOW" 39 "$RESET"
else
    printf '  %sNext :%s tester manuellement\n' "$BOLD" "$RESET"
    printf '         curl -I %s\n' "$SMOKE_URL"
    printf '         curl -I https://api.gamestackr.com/v1/docs/\n'
fi
printf '\n'
