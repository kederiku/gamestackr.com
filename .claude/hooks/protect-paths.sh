#!/bin/bash
# PreToolUse(Edit|Write|MultiEdit) — frontière technique pour la section
# « Ce qu'il ne faut pas faire sans demander » de CLAUDE.md.
# exit 2 = blocage, le message stderr est renvoyé à Claude.
INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
[ -z "$FILE" ] && exit 0
deny() { echo "$1" >&2; exit 2; }
case "$FILE" in
  *.env.example) exit 0 ;;
  */apps/mobile/android/*|*/apps/mobile/ios/*)
    deny "Bloqué : $FILE — apps/mobile/android|ios sont régénérés par 'expo prebuild' à chaque build EAS, toute modif manuelle sera perdue. Passer par app.json ou un config plugin Expo (agent expo-specialist)." ;;
  */pnpm-lock.yaml)
    deny "Bloqué : pnpm-lock.yaml ne se modifie jamais à la main (cf. CLAUDE.md). Utiliser 'pnpm install' / 'pnpm add'." ;;
  */apps/api/uv.lock)
    deny "Bloqué : uv.lock ne se modifie jamais à la main (cf. CLAUDE.md). Utiliser 'uv sync' / 'uv add' dans apps/api." ;;
  */packages/api-types/src/openapi.ts)
    deny "Bloqué : openapi.ts est généré depuis l'OpenAPI du backend. Lancer 'make api-up && make gen-types' (gate CI api-types-drift)." ;;
  *.env|*/.env.*)
    deny "Bloqué : fichier .env (secrets). Demander à l'utilisateur de faire la modification lui-même." ;;
esac
exit 0
