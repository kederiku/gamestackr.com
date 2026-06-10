#!/bin/bash
# PostToolUse(Edit|Write|MultiEdit) — rappelle la gate CI api-types-drift
# après modification d'un fichier DRF qui influence le schéma OpenAPI.
# Une seule injection par session (sentinel /tmp) pour ne pas spammer le contexte.
INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
case "$FILE" in
  */apps/api/*serializers*.py|*/apps/api/*views*.py|*/apps/api/*urls*.py|*/apps/api/*filters*.py|*/apps/api/*models*.py)
    S=$(echo "$INPUT" | jq -r '.session_id')
    SENTINEL="/tmp/gsr-gentypes-$S"
    [ -f "$SENTINEL" ] && exit 0
    touch "$SENTINEL"
    cat <<'EOF'
{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"Fichier DRF modifié : le schéma OpenAPI a probablement changé. Avant de committer : `make api-up` (force-recreate si le conteneur tournait déjà — sur macOS il sert un schéma périmé) puis `make gen-types`, et committer packages/api-types/src/openapi.ts — sinon la gate CI api-types-drift sera rouge. Rappel : les docstrings DRF deviennent des descriptions OpenAPI, un changement de docstring suffit à créer un drift."}}
EOF
    ;;
esac
exit 0
