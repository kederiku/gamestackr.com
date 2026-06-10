#!/bin/bash
# PostToolUse(Edit|Write|MultiEdit) — formate ET fixe le fichier modifié.
# Python (apps/api) : ruff check --fix puis ruff format (ordre recommandé).
# TS/JS : biome check --write (aligné sur le gate `make lint`).
# biome.json exclut déjà openapi.ts et les lockfiles — aucun risque sur les fichiers générés.
command -v jq >/dev/null 2>&1 || { echo 'hook format: jq introuvable' >&2; exit 1; }
FILE=$(jq -r '.tool_input.file_path // empty')
[ -z "$FILE" ] && exit 0
case "$FILE" in
  *apps/api/*.py)
    (cd "$CLAUDE_PROJECT_DIR/apps/api" && uv run ruff check --fix --quiet "$FILE" >/dev/null 2>&1; uv run ruff format "$FILE" >/dev/null 2>&1) || true
    ;;
  *apps/api/*) exit 0 ;;
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.jsonc)
    (cd "$CLAUDE_PROJECT_DIR" && pnpm exec biome check --write "$FILE" >/dev/null 2>&1) || true
    ;;
esac
exit 0
