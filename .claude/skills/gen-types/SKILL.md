---
name: gen-types
description: Régénère packages/api-types depuis l'OpenAPI du backend Django après une modif de serializer ou viewset. À utiliser quand l'utilisateur dit "régénère les types", "mets à jour api-types", "j'ai changé l'API", ou modifie un serializer/viewset DRF.
---

# Régénérer les types API partagés

Le backend Django expose un schéma OpenAPI via drf-spectacular sur `/v1/schema/`. `packages/api-types` est généré depuis ce schéma via `openapi-typescript`. Web + mobile consomment ces types via `@gamestackr/api-types`.

## Étapes

1. **Backend doit tourner** : vérifier avec `make api-ps`. Sinon : `make api-up` (+ `make api-migrate` si premier démarrage).
2. **Lancer la génération** :
   ```bash
   make gen-types
   ```
3. **Vérifier la diff** :
   ```bash
   git diff packages/api-types/
   ```
   Confirmer que la diff correspond bien aux changements API attendus (nouveaux endpoints, nouveaux champs, breaking changes…).
4. **Re-typecheck les consommateurs** :
   ```bash
   make web-typecheck
   make mobile-typecheck
   ```
   Une erreur ici signale un appel client qui dépendait d'un ancien champ — à corriger.

## Si ça échoue

- **"Connection refused"** : le backend n'est pas démarré. `make api-up`.
- **Schéma vide ou erreur drf-spectacular** : entrer dans le conteneur (`make api-bash`) et `python manage.py spectacular --validate --fail-on-warn` pour voir les warnings.
- **Diff énorme et inattendue** : probablement une dépendance qui a bougé. Vérifier `git log -- apps/api/` pour voir si un autre changement a précédé.

## Quand NE PAS lancer

- Modif uniquement front (composant, route, hook) qui ne touche pas à l'API → inutile.
- Refacto Python sans changement de signature publique (rename interne, helper privé…) → inutile.
