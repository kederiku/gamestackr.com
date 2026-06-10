---
name: deploy-checklist
description: Vérifications préalables à un déploiement vers o2switch (API ou web) — gates lint/test/typecheck, regen requirements/types, état de la branche, variables d'env. À utiliser quand l'utilisateur dit "prêt à déployer ?", "checklist deploy", "je vais push", ou avant `make deploy-api` / `make deploy-web`.
allowed-tools: Bash(make api-test), Bash(make api-lint), Bash(make api-check), Bash(make api-requirements), Bash(make web-typecheck), Bash(make web-test), Bash(make web-build), Bash(git fetch *), Bash(docker compose exec web python manage.py makemigrations --check --dry-run)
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
- [ ] Pas de migration locale non générée : `docker compose exec web python manage.py makemigrations --check --dry-run` (exit 1 si migration manquante — ne pas passer par `make`, qui consommerait les flags).
- [ ] Lancer `make api-requirements` et committer le diff de `apps/api/requirements.txt` si `uv.lock` a changé — le script de deploy ne régénère **pas** : il échoue si le fichier est absent, et warn seulement s'il est périmé.
- [ ] Si modif `apps/api/` qui change la signature publique : `make gen-types` ET déploiement web prévu en suivant (sinon le client va breaker).

```bash
make deploy-api                       # full
make deploy-api ARGS=--dry-run        # rsync -n + skip modifs SSH (audit sans toucher le serveur)
```

## Web (Vite) — `make deploy-web`

- [ ] `make web-typecheck` clean.
- [ ] `make web-test` passe.
- [ ] `make web-build` réussit en local (vérifie qu'aucune erreur n'arrivera au build distant).
- [ ] `@gamestackr/api-types` à jour si l'API a changé.
- [ ] `O2SWITCH_WEB_API_URL` correct dans `.env.deploy` (= URL de prod du backend, ex. `https://api.gamestackr.com`).
- [ ] `RENDER_BYPASS_TOKEN` de l'app Node cPanel = même valeur que côté API Django (cf. `deploy/o2switch/README-web-ssr.md`) — sinon 500 au rendu SSR.

```bash
make deploy-web                          # full build + rsync
make deploy-web ARGS=--dry-run           # audit sans toucher le serveur
make deploy-web ARGS=--skip-build        # rsync seul (itération rapide après deploy précédent)
```

## Post-déploiement

- **Smoke test API** : `curl https://api.gamestackr.com/v1/docs/` répond 200.
- **Smoke test web (SSR)** : `curl -s https://gamestackr.com/ | grep '<title>'` (le HTML est bien rendu serveur) et `curl -sI https://gamestackr.com/sitemap.xml` (200).
- **Smoke test web (app)** : ouvrir l'URL prod, faire un login, vérifier que `/v1/me/` renvoie l'utilisateur.
- **Sentry** : checker que le nouveau release apparaît bien (lié au SHA git court).
- **Si problème** : `git revert` + redeploy plutôt que rollback manuel sur le serveur.

## Bloqueurs à signaler immédiatement

- Working tree dirty → demander à l'utilisateur s'il veut commit/stash avant.
- Tests qui échouent → ne pas tenter de déployer, expliquer ce qui casse.
- `.env.deploy` absent ou clé manquante → le script va échouer, prévenir avant de lancer.
- Migration en attente → le script l'appliquera en prod ; confirmer avec l'utilisateur que c'est OK (backup ? rollback prévu ?).
