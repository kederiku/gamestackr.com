#!/bin/bash
# SessionStart(startup|resume) — injecte l'état de la stack Docker dans le contexte.
# (Le statut git est déjà injecté nativement par Claude Code.)
cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! docker info >/dev/null 2>&1; then
  echo "Docker : démon non démarré — make api-test / api-migrate / gen-types indisponibles tant que Docker Desktop n'est pas lancé."
  exit 0
fi
STATUS=$(docker compose ps --format '{{.Service}}={{.State}}' 2>/dev/null | tr '\n' ' ')
if [ -z "$STATUS" ]; then
  echo "Docker : stack api arrêtée — lancer make api-up avant api-test / gen-types / api-migrate."
else
  echo "Docker : $STATUS"
fi
exit 0
