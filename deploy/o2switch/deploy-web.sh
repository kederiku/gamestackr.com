#!/usr/bin/env bash
# =============================================================================
# Déploiement automatisé apps/web (React Router SSR, app Node) → o2switch.
#
# La web app est en `ssr: true` : on déploie une APP NODE (Passenger), pas des
# fichiers statiques. Mise en place cPanel (une fois) : cf. README-web-ssr.md.
#
# Usage :
#   bash deploy/o2switch/deploy-web.sh              # build SSR + bundle + deploy
#   bash deploy/o2switch/deploy-web.sh --skip-build # deploy sans rebuild
#   bash deploy/o2switch/deploy-web.sh --dry-run    # rsync -n, no upload
#
# Config : deploy/o2switch/.env.deploy (cf. .env.deploy.example) — O2SWITCH_WEB_PATH
#          doit être l'Application root de l'app Node cPanel, et O2SWITCH_WEB_API_URL
#          l'URL de l'API (figée dans le bundle au build).
# Le bundle embarque son propre node_modules (npm, pur JS portable) → pas de
# « Run NPM Install » cPanel ; un simple restart Passenger suffit.
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
WEB_DIR="$REPO_ROOT/apps/web"

TOTAL_STEPS=4
START_EPOCH=$SECONDS

# ----- Couleurs --------------------------------------------------------------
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
SKIP_BUILD=0
for arg in "$@"; do
    case "$arg" in
        --dry-run|-n)    DRY_RUN=1 ;;
        --skip-build)    SKIP_BUILD=1 ;;
        --help|-h)
            sed -n '3,11p' "$0" | sed 's/^# \?//'
            exit 0
            ;;
        *)
            err "argument inconnu : $arg"
            err "options : --dry-run | --skip-build | --help"
            exit 2
            ;;
    esac
done

banner "Déploiement o2switch — gamestackr web (SSR Node)"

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
require_var O2SWITCH_WEB_PATH
: "${O2SWITCH_PORT:=22}"
: "${O2SWITCH_WEB_API_URL:=https://api.gamestackr.com}"

SSH_TARGET="$O2SWITCH_USER@$O2SWITCH_HOST"

# SSH ControlMaster (cf. deploy.sh pour la justif).
CONTROL_PATH="${TMPDIR:-/tmp}/gamestackr-deploy-web-ssh-$$"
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

cleanup_ssh_control() {
    if [[ -S "$CONTROL_PATH" ]]; then
        ssh -O exit -o "ControlPath=$CONTROL_PATH" \
            "$O2SWITCH_USER@$O2SWITCH_HOST" 2>/dev/null || true
    fi
}
trap cleanup_ssh_control EXIT

# ----- Affichage de la config ------------------------------------------------
MODE_LABEL=$([[ $DRY_RUN -eq 1 ]] && echo "${YELLOW}DRY-RUN${RESET}" || echo "${GREEN}DEPLOY${RESET}")
[[ $SKIP_BUILD -eq 1 ]] && MODE_LABEL="$MODE_LABEL ${DIM}(--skip-build)${RESET}"
printf '\n  %sMode      :%s %b\n'  "$BOLD" "$RESET" "$MODE_LABEL"
printf '  %sCible SSH :%s %s@%s%s%s:%s\n' \
    "$BOLD" "$RESET" "$O2SWITCH_USER" "$BOLD" "$O2SWITCH_HOST" "$RESET" "$O2SWITCH_PORT"
printf '  %sWeb path  :%s %s\n'  "$BOLD" "$RESET" "$O2SWITCH_WEB_PATH"
printf '  %sAPI URL   :%s %s\n'  "$BOLD" "$RESET" "$O2SWITCH_WEB_API_URL"

# =============================================================================
# Étape 1 — Build SSR + bundle Node autonome
# =============================================================================
CURRENT_STEP="build"
step 1 "Build SSR + bundle Node (apps/web)"
step_start

BUNDLE_DIR="$WEB_DIR/.deploy-bundle"

if [[ $SKIP_BUILD -eq 1 ]]; then
    sub "Skip build (--skip-build) — utilise le build/ existant"
    if [[ ! -f "$WEB_DIR/build/server/index.js" ]]; then
        err "apps/web/build/server/index.js absent. Lance sans --skip-build pour rebuild."
        exit 1
    fi
else
    sub "VITE_API_URL = $O2SWITCH_WEB_API_URL"
    sub "pnpm install --frozen-lockfile"
    (cd "$REPO_ROOT" && pnpm install --frozen-lockfile) 2>&1 | indent_output

    # `pnpm --filter web build` = `react-router build` (ssr:true) → build/server/
    # (handler SSR) + build/client/ (assets + statiques). VITE_API_URL est figée
    # dans le bundle ; l'API est fetchée par le serveur SSR À L'EXÉCUTION.
    sub "pnpm --filter web build (react-router build, SSR)"
    (
        cd "$REPO_ROOT"
        VITE_API_URL="$O2SWITCH_WEB_API_URL" pnpm --filter web build
    ) 2>&1 | indent_output
fi

if [[ ! -f "$WEB_DIR/build/server/index.js" || ! -d "$WEB_DIR/build/client" ]]; then
    err "Build SSR a échoué : build/server/index.js ou build/client/ absent."
    exit 1
fi
ok "Build SSR OK ($(du -sh "$WEB_DIR/build" | cut -f1))"

# Bundle de prod : build/ + server.mjs + server/ (helpers runtime) + package.json
# épuré + node_modules AUTONOME. On installe nous-mêmes les deps et on les EMBARQUE,
# au lieu de dépendre du « Run NPM Install » de cPanel (peu fiable : échecs
# récurrents → l'app Passenger démarre sans deps → ERR_MODULE_NOT_FOUND sur
# `@react-router/express`). C'est sûr car toutes les deps de prod sont du PUR JS
# (aucun binaire natif) : un node_modules installé ici tourne tel quel sur le
# Linux o2switch. Les packages workspace `@gamestackr/*` sont bundlés dans
# build/server (ssr.noExternal de vite.config) → le package.json ne liste que des
# deps npm.
sub "Bundle de prod (build/ + server.mjs + server/ + package.json épuré + node_modules)"
rm -rf "$BUNDLE_DIR"
mkdir -p "$BUNDLE_DIR"
cp -R "$WEB_DIR/build" "$BUNDLE_DIR/build"
cp "$WEB_DIR/server.mjs" "$BUNDLE_DIR/server.mjs"
# Helpers runtime importés par server.mjs (micro-cache HTML + proxy sitemap) :
# `import … from "./server/htmlCache.mjs"`. Ce dossier DOIT être dans le bundle,
# sinon ERR_MODULE_NOT_FOUND au démarrage Passenger → l'app Node ne boot pas et
# le site renvoie 500/exited prematurely.
cp -R "$WEB_DIR/server" "$BUNDLE_DIR/server"
# package.json épuré : deps npm seules (sans @gamestackr/* ni devDeps), aux
# versions PINNÉES (exactes, lues depuis node_modules = celles du build) et non
# les ranges `^` → le node_modules installé est aligné sur le bundle build/server.
node -e '
const fs = require("fs"), path = require("path");
const p = require(process.argv[1]);
const repoRoot = process.argv[3];
const deps = {};
for (const [k, v] of Object.entries(p.dependencies || {})) {
  if (k.startsWith("@gamestackr/")) continue;
  let ver = v;
  try { ver = require(path.join(repoRoot, "node_modules", k, "package.json")).version; } catch {}
  deps[k] = ver;
}
fs.writeFileSync(
  process.argv[2],
  JSON.stringify({ name: p.name, version: p.version, private: true, type: "module", dependencies: deps }, null, 2) + "\n",
);
' "$WEB_DIR/package.json" "$BUNDLE_DIR/package.json" "$REPO_ROOT"
# node_modules autonome : `npm` (PAS pnpm → arbre à plat, sans symlinks vers un
# store global, donc rsyncable tel quel). --omit=dev : deps de prod seules.
# --ignore-scripts : pas de postinstall (aucune de nos deps n'en a besoin ; évite
# tout artefact natif spécifique à la plateforme de build).
sub "npm install (node_modules autonome, pur JS → portable Mac→Linux)"
(cd "$BUNDLE_DIR" && npm install --omit=dev --no-audit --no-fund --ignore-scripts) 2>&1 | indent_output
if [[ ! -f "$BUNDLE_DIR/server.mjs" || ! -f "$BUNDLE_DIR/build/server/index.js" \
      || ! -f "$BUNDLE_DIR/server/htmlCache.mjs" \
      || ! -f "$BUNDLE_DIR/package.json" || ! -d "$BUNDLE_DIR/node_modules/@react-router/express" ]]; then
    err "Bundle incomplet ($BUNDLE_DIR) — server.mjs / server/htmlCache.mjs / build/server / package.json / node_modules manquant."
    exit 1
fi

# Garde dynamique : TOUT chemin relatif référencé par server.mjs (import statique
# OU dynamique, ex. `from "./server/htmlCache.mjs"` / `import("./build/...")`)
# doit exister dans le bundle. Évite de re-maintenir une liste à la main — c'est
# précisément l'oubli de `./server/` qui avait cassé la prod (ERR_MODULE_NOT_FOUND
# au boot Passenger). Biome impose les double-quotes → on ne matche que `"./…"`.
MISSING_REFS=()
while IFS= read -r rel; do
    [[ -z "$rel" ]] && continue
    [[ -e "$BUNDLE_DIR/$rel" ]] || MISSING_REFS+=("$rel")
done < <(grep -oE '"\./[^"]+"' "$WEB_DIR/server.mjs" | tr -d '"' | sort -u)
if [[ ${#MISSING_REFS[@]} -gt 0 ]]; then
    err "Bundle incomplet — chemins relatifs de server.mjs absents du bundle : ${MISSING_REFS[*]}"
    err "→ ajouter le(s) fichier(s)/dossier(s) à l'étape de bundle (cp) ci-dessus."
    exit 1
fi

ok "Bundle prêt ($(du -sh "$BUNDLE_DIR" | cut -f1)), node_modules embarqué"

step_end

# =============================================================================
# Étape 2 — Pré-flight SSH
# =============================================================================
CURRENT_STEP="pre-flight"
step 2 "Test de connexion SSH"
step_start

if [[ $DRY_RUN -eq 0 ]]; then
    sub "Test SSH..."
    if "${SSH_BASE[@]}" -o ConnectTimeout=10 -o BatchMode=yes "$SSH_TARGET" 'echo ok' >/dev/null 2>&1; then
        ok "SSH OK ($SSH_TARGET)"
    else
        err "SSH indisponible. Vérifie host/port/clé dans $ENV_FILE."
        exit 1
    fi
else
    sub "[dry-run] skip"
fi

step_end

# =============================================================================
# Étape 3 — rsync bundle Node → app root + restart Passenger
# =============================================================================
CURRENT_STEP="rsync"
step 3 "rsync bundle Node → $SSH_TARGET:$O2SWITCH_WEB_PATH/ + restart Passenger"
step_start

# --delete : nettoie l'ancien contenu, MAIS on EXCLUT les fichiers gérés par
# cPanel/Passenger (sinon on casserait l'app Node) : `.htaccess` (config
# Passenger générée par cPanel), `tmp/` (restart.txt), `.well-known/` (AutoSSL),
# et les fichiers d'env cPanel. node_modules EST synchronisé (embarqué dans le
# bundle). ⚠️ O2SWITCH_WEB_PATH doit être l'Application root de l'app Node cPanel
# (cf. README-web-ssr.md), PAS un docroot statique partagé.
RSYNC_OPTS=(
    -av --delete --human-readable --stats
    --exclude='.htaccess'
    --exclude='tmp/'
    --exclude='.well-known/'
    --exclude='.env'
    --exclude='.cpanel/'
)
[[ $DRY_RUN -eq 1 ]] && RSYNC_OPTS+=( -n )

# Si node_modules distant est un SYMLINK (créé par le nodevenv cPanel), rsync ne
# doit pas écrire « à travers » : on retire le lien d'abord pour poser notre vrai
# dossier. `rm -f` sur un symlink ne supprime QUE le lien (pas sa cible). On ne
# touche pas à un vrai dossier (incrémental rsync préservé aux deploys suivants).
if [[ $DRY_RUN -eq 0 ]]; then
    sub "Pré-nettoyage d'un éventuel node_modules symlink (nodevenv)"
    "${SSH_BASE[@]}" "$SSH_TARGET" \
        "[ -L '$O2SWITCH_WEB_PATH/node_modules' ] && rm -f '$O2SWITCH_WEB_PATH/node_modules' || true" \
        2>&1 | indent_output
fi

if [[ $DRY_RUN -eq 1 ]]; then
    sub "rsync ${BOLD}--dry-run${RESET}"
else
    sub "Synchronisation du bundle (build/ + server.mjs + server/ + package.json + node_modules)"
fi

rsync "${RSYNC_OPTS[@]}" \
    -e "${SSH_BASE[*]}" \
    "$BUNDLE_DIR/" \
    "$SSH_TARGET:$O2SWITCH_WEB_PATH/" 2>&1 | indent_output

# Restart Passenger : `touch tmp/restart.txt` dans l'app root (cPanel Node app).
if [[ $DRY_RUN -eq 0 ]]; then
    sub "Restart Passenger (touch tmp/restart.txt)"
    "${SSH_BASE[@]}" "$SSH_TARGET" \
        "mkdir -p '$O2SWITCH_WEB_PATH/tmp' && touch '$O2SWITCH_WEB_PATH/tmp/restart.txt'" \
        2>&1 | indent_output
    ok "Passenger redémarré"
    info "node_modules est embarqué dans le bundle → AUCUN « Run NPM Install » cPanel à faire."
else
    sub "[dry-run] skip restart Passenger"
fi

step_end

# =============================================================================
# Étape 4 — Smoke test HTTP
# =============================================================================
CURRENT_STEP="smoke-test"
step 4 "Smoke test HTTP"
step_start

# En --dry-run, rien n'a été déployé : on NE frappe PAS la prod (sinon le
# résultat reflète le déploiement PRÉCÉDENT → signal trompeur).
if [[ $DRY_RUN -eq 1 ]]; then
    sub "[dry-run] skip smoke test (aucune requête vers la prod)"
else
    # URL du site : on déduit le domaine de l'API URL en virant le
    # sous-domaine "api." (heuristique : ça matche notre cas, sinon override
    # via la var O2SWITCH_WEB_SMOKE_URL dans .env.deploy).
    SMOKE_URL="${O2SWITCH_WEB_SMOKE_URL:-}"
    if [[ -z "$SMOKE_URL" ]]; then
        SMOKE_URL=$(echo "$O2SWITCH_WEB_API_URL" | sed 's|//api\.|//|')
        SMOKE_URL="$SMOKE_URL/"
    fi
    sub "URL testée : $SMOKE_URL"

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
            warn "Vérifier : DNS gamestackr.com, document root cPanel, AutoSSL"
            ;;
    esac
fi

step_end

# ----- Récap final -----------------------------------------------------------
TOTAL_ELAPSED=$((SECONDS - START_EPOCH))
printf '\n'
banner "Déploiement web terminé en ${TOTAL_ELAPSED}s"
if [[ $DRY_RUN -eq 1 ]]; then
    printf '  %sMode dry-run : rien n%cest réellement modifié sur le serveur.%s\n' \
        "$YELLOW" 39 "$RESET"
else
    printf '  %sNext :%s ouvre %s%s%s dans ton navigateur\n' \
        "$BOLD" "$RESET" "$BOLD" "$SMOKE_URL" "$RESET"
    printf '         vérifie : F5 sur une route profonde renvoie l%capp (pas 404)\n' 39
    printf '                   login pose bien le cookie httpOnly cross-domain\n'
fi
printf '\n'
