---
name: gen-types
description: Régénère packages/api-types depuis l'OpenAPI du backend Django après une modif de serializer ou viewset. À utiliser quand l'utilisateur dit "régénère les types", "mets à jour api-types", "j'ai changé l'API", ou modifie un serializer/viewset DRF.
allowed-tools: Bash(make api-ps), Bash(make api-up), Bash(make gen-types), Bash(make web-typecheck), Bash(make mobile-typecheck), Bash(git diff *), Bash(docker compose up -d --force-recreate web)
---

# Régénérer les types API partagés

Le backend Django expose un schéma OpenAPI via drf-spectacular sur `/v1/schema/`. `packages/api-types` est généré depuis ce schéma via `openapi-typescript`. Web + mobile consomment ces types via `@gamestackr/api-types`.

## Étapes

1. **Backend doit tourner** : vérifier avec `make api-ps`. Sinon : `make api-up` (+ `make api-migrate` si premier démarrage).
2. **Après toute modif de viewset/serializer, forcer un conteneur frais** :
   ```bash
   docker compose up -d --force-recreate web
   ```
   Un simple restart ne suffit pas — `/v1/schema/` est derrière `cache_page(86400)` (24 h) et le runserver Docker macOS ne hot-reload pas. Vérifier que le schéma servi contient bien le changement :
   ```bash
   curl -s 'http://localhost:8000/v1/schema/?format=json' | grep '<chaîne attendue>'
   ```
3. **Lancer la génération** :
   ```bash
   make gen-types
   ```
4. **Vérifier la diff** :
   ```bash
   git diff packages/api-types/
   ```
   Confirmer que la diff correspond bien aux changements API attendus (nouveaux endpoints, nouveaux champs, breaking changes…).
5. **Re-typecheck les consommateurs** :
   ```bash
   make web-typecheck
   make mobile-typecheck
   ```
   Une erreur ici signale un appel client qui dépendait d'un ancien champ — à corriger.
6. **Committer le résultat** :
   ```bash
   git add packages/api-types/src/openapi.ts
   git commit -m "chore(api-types): regen openapi"
   ```
   La gate CI `api-types-drift` régénère le schéma depuis un backend démarré et **échoue si un diff apparaît** — un `openapi.ts` régénéré mais non committé = CI rouge.

## Si ça échoue

- **"Connection refused"** : le backend n'est pas démarré. `make api-up`.
- **Schéma vide ou erreur drf-spectacular** : entrer dans le conteneur (`make api-bash`) et `python manage.py spectacular --validate --fail-on-warn` pour voir les warnings.
- **Diff vide alors qu'un changement API a été fait** : schéma en cache / conteneur pas rechargé → `docker compose up -d --force-recreate web` puis relancer.
- **Diff énorme et inattendue** : probablement une dépendance qui a bougé. Vérifier `git log -- apps/api/` pour voir si un autre changement a précédé.

## Quand NE PAS lancer

- Modif uniquement front (composant, route, hook) qui ne touche pas à l'API → inutile.
- Refacto Python sans changement de signature publique (rename interne, helper privé…) → inutile.
- ⚠️ **Attention** : un changement de **docstring** de viewset/action DRF modifie le schéma (les docstrings deviennent les descriptions d'opérations OpenAPI) → regen + commit requis. Mettre les détails d'implémentation en commentaires `#`, pas dans le docstring.
