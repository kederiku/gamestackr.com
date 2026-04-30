#!/usr/bin/env bash
# Génère les types TypeScript depuis le schéma OpenAPI du backend.
# Le backend doit être démarré (make api-up) avant de lancer ce script.

set -euo pipefail

API_URL="${API_URL:-http://localhost:8000/api/schema/}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$SCRIPT_DIR/../src/openapi.ts"

echo "→ Téléchargement du schéma depuis $API_URL"
if ! curl -fsS "$API_URL" -o /tmp/gamestackr-schema.yml; then
  echo "✗ Impossible de joindre $API_URL — le backend est-il démarré ? (make api-up)" >&2
  exit 1
fi

echo "→ Génération des types vers $OUT"
pnpm exec openapi-typescript /tmp/gamestackr-schema.yml -o "$OUT"

echo "✓ Types générés dans $OUT"
