---
name: deploy-checklist
description: Vérifications préalables à un déploiement vers o2switch (API ou web) — gates lint/test/typecheck, regen requirements/types, état de la branche, variables d'env. À utiliser quand l'utilisateur dit "prêt à déployer ?", "checklist deploy", "je vais push", ou avant `make deploy-api` / `make deploy-web`.
---

# Checklist de déploiement o2switch

Cible : `deploy/o2switch/`. Deux scripts : `deploy.sh` (API) et `deploy-web.sh` (web). Le déploiement écrit `apps/api/.release` (SHA git court) → injecté dans `SENTRY_RELEASE`.

## Préalables communs

1. **Branche** : sur `main` (ou tag) ? Sinon confirmer avec l'utilisateur que c'est volontaire.
   ```bash
   git status
   git branch --show-current
   ```
2. **Working tree clean** : pas de modifs uncommittées.
   ```bash
   git status --porcelain   # doit être vide
   ```
3. **Pull du remote** : on déploie le dernier état.
   ```bash
   git fetch && git log --oneline HEAD..@{u}
   ```
4. **Variables de déploiement** : `deploy/o2switch/.env.deploy` doit exister (jamais committé). Lister les clés attendues sans en révéler la valeur.

## API (Django) — `make deploy-api`

- [ ] `make api-test` passe (suite complète, pas juste un test ciblé).
- [ ] `make api-lint` clean (ruff).
- [ ] `make api-check` passe (`manage.py check --deploy`).
- [ ] Pas de migration locale non générée : `make api-makemigrations --dry-run` ne propose rien.
- [ ] `make api-requirements` à jour (le script de deploy le régénère, mais vérifier le diff).
- [ ] Si modif `apps/api/` qui change la signature publique : `make gen-types` ET déploiement web prévu en suivant (sinon le client va breaker).

```bash
make deploy-api                       # full
make deploy-api ARGS=--skip-deps      # skip pip install si pas de nouvelle dep
```

## Web (Vite) — `make deploy-web`

- [ ] `make web-typecheck` clean.
- [ ] `make web-test` passe.
- [ ] `make web-build` réussit en local (vérifie qu'aucune erreur n'arrivera au build distant).
- [ ] `@gamestackr/api-types` à jour si l'API a changé.
- [ ] `O2SWITCH_WEB_API_URL` correct dans `.env.deploy` (= URL de prod du backend, ex. `https://api.gamestackr.com`).

```bash
make deploy-web                          # full build + rsync
make deploy-web ARGS=--skip-build        # rsync seul (itération rapide après deploy précédent)
```

## Post-déploiement

- **Smoke test API** : `curl https://api.gamestackr.com/v1/docs/` répond 200.
- **Smoke test web** : ouvrir l'URL prod, faire un login, vérifier que `/v1/me/` renvoie l'utilisateur.
- **Sentry** : checker que le nouveau release apparaît bien (lié au SHA git court).
- **Si problème** : `git revert` + redeploy plutôt que rollback manuel sur le serveur.

## Bloqueurs à signaler immédiatement

- Working tree dirty → demander à l'utilisateur s'il veut commit/stash avant.
- Tests qui échouent → ne pas tenter de déployer, expliquer ce qui casse.
- `.env.deploy` absent ou clé manquante → le script va échouer, prévenir avant de lancer.
- Migration en attente → le script l'appliquera en prod ; confirmer avec l'utilisateur que c'est OK (backup ? rollback prévu ?).
