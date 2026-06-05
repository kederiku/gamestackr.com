# @gamestackr/api-types

Types TypeScript générés depuis le schéma OpenAPI de l'API Django (drf-spectacular). Sert de contrat partagé entre `apps/api` (source du schéma) et les clients TS `apps/web` + `apps/mobile` (et `packages/api-client`).

## Régénérer

```bash
# depuis la racine — le backend doit tourner
make api-up
make gen-types
```

Le script appelle `http://localhost:8000/v1/schema/` et écrit `src/openapi.ts`. Ce fichier est **versionné** (commité), il fait partie du contrat.

## Quand régénérer

Après toute modification de l'API qui change le schéma OpenAPI :

- nouvel endpoint
- modification d'un serializer (champs ajoutés/retirés/renommés)
- changement de méthode HTTP, code de réponse, query params

Si tu oublies, le mobile compilera contre des types périmés et tu auras des erreurs runtime.

## Usage

```ts
import type { components, paths } from "@gamestackr/api-types";

// Schémas réutilisables
type User = components["schemas"]["User"];

// Forme exacte d'une réponse
type MeResponse =
  paths["/v1/me/"]["get"]["responses"]["200"]["content"]["application/json"];

// Forme exacte d'un body de requête
type LoginBody =
  paths["/v1/auth/token/"]["post"]["requestBody"]["content"]["application/json"];
```

## Pièges connus

- **`Module not found: @gamestackr/api-types`** : `pnpm install` à la racine pour relier le workspace.
- **Types "any" partout** : `src/openapi.ts` n'a pas été généré — lancer `make gen-types`.
- **Backend non joignable** : le script échoue avec un message clair si `localhost:8000/v1/schema/` ne répond pas.

## Structure

```
packages/api-types/
├── package.json          # @gamestackr/api-types (private, workspace)
├── scripts/generate.sh   # curl + openapi-typescript
└── src/
    ├── index.ts          # ré-exporte les types
    └── openapi.ts        # GÉNÉRÉ — ne pas éditer à la main
```
