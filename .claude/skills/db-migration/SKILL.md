---
name: db-migration
description: Crée et applique une migration Django en toute sécurité (génération, revue manuelle obligatoire, dry-run, application, vérif rollback). À utiliser quand l'utilisateur dit "migration", "modifie le modèle X", "ajoute une colonne", "supprime un champ", ou modifie un fichier `models.py`.
allowed-tools: Bash(make api-makemigrations), Bash(make api-test), Bash(make api-migrate), Bash(docker compose exec web python manage.py sqlmigrate *), Bash(docker compose exec web python manage.py makemigrations *)
---

# Migration Django — workflow sûr

Une migration mal pensée peut bloquer un déploiement en prod ou corrompre des données. Toujours suivre cette procédure.

## 1. Modifier le modèle

```python
# apps/api/apps/<app>/models.py
class MyModel(models.Model):
    new_field = models.CharField(max_length=100, null=True, blank=True)  # cf. règles ci-dessous
```

**Règles d'or sur la première migration d'un champ** :

| Type de changement | Stratégie sûre |
|---|---|
| **Ajouter un champ nullable** | `null=True, blank=True` directement. Sûr. |
| **Ajouter un champ NOT NULL** | 2 étapes : (1) `null=True` + migration + backfill ; (2) `null=False` + migration. Ne **jamais** ajouter NOT NULL en une étape sur table avec lignes. |
| **Renommer un champ** | Django propose, **revoir** la migration générée : il peut hésiter entre `RenameField` et `RemoveField+AddField`. La 2e perd les données. |
| **Changer un type** | 2 étapes idéalement : ajouter le nouveau champ, backfill, supprimer l'ancien. |
| **Supprimer un champ** | Faire 2 déploiements : (1) retirer toutes les références code, (2) `RemoveField`. Sinon l'ancien code en prod casse pendant le déploiement. |
| **Ajouter un index** | OK, mais sur grosse table → `migrations.RunSQL` avec `ALTER TABLE … ADD INDEX …, ALGORITHM=INPLACE, LOCK=NONE` (MariaDB — `CREATE INDEX CONCURRENTLY` est du PostgreSQL, inexistant ici). |
| **Contrainte unique** | Vérifier d'abord qu'il n'y a pas de doublons en prod (sinon la migration crashe). |

## 2. Générer la migration (sans l'appliquer)

```bash
docker compose exec web python manage.py makemigrations --dry-run -v 2   # voir ce qui serait généré
make api-makemigrations                                                   # générer
```

(Pour une session interactive, entrer dans `make api-bash` puis lancer les commandes à la main — ne pas chaîner avec `&&`.)

## 3. **Revue manuelle obligatoire** du fichier généré

Ouvrir `apps/api/apps/<app>/migrations/000X_<nom>.py` et vérifier :

- [ ] Les opérations correspondent à ce qui était attendu.
- [ ] Pas de `RemoveField` inattendu (typiquement après un rename mal détecté).
- [ ] Si ajout de NOT NULL → présence d'un `default=` (Django demandera sinon, et un default mal choisi corrompt les données existantes).
- [ ] Si data migration nécessaire → ajouter une opération `migrations.RunPython` avec `reverse_code` (rollback).
- [ ] Dépendances (`dependencies = [...]`) cohérentes — ne pas modifier à la main sauf cas particulier.

## 4. Dry-run SQL

```bash
docker compose exec web python manage.py sqlmigrate <app> 000X   # affiche le SQL généré
```

Lire le SQL. Pour MariaDB, surveiller :
- `ALTER TABLE` sur une grosse table → lock potentiel.
- Index sans `ALGORITHM=INPLACE` sur table volumineuse.
- Suppression de colonne → vérifier qu'aucun code en prod n'y accède plus.

## 5. Appliquer en local

```bash
make api-migrate
make api-test                # toute la suite doit passer
```

## 6. Tester le rollback (recommandé)

```bash
docker compose exec web python manage.py migrate <app> 000<X-1>   # revient à la migration précédente
docker compose exec web python manage.py migrate <app>            # ré-applique
```

Si le rollback échoue, c'est qu'il manque un `reverse_code` ou que l'opération n'est pas réversible. À documenter dans le commit.

## 7. Commit

- **Inclure la migration et le code applicatif dans le même commit** quand c'est un changement direct (champ ajouté + utilisation immédiate). Sinon le code partiel casse.
- **Séparer en 2 commits** quand c'est une stratégie en 2 phases (NOT NULL en 2 temps, suppression différée).
- Message : `feat(api): add <field> to <model>` (suivre les conventions du repo).

## 8. Déploiement (cf. skill `deploy-checklist`)

`make deploy-api` applique les migrations automatiquement. Avant de déployer :
- [ ] Confirmer avec l'utilisateur que la migration peut s'exécuter en prod (durée estimée si grosse table).
- [ ] Avoir un backup ou snapshot DB récent.
- [ ] Plan B documenté si la migration échoue à mi-chemin.

## Pièges classiques

- **Migration sur env de tests** : `pytest-django` applique les migrations dans la DB de test. Si la migration crashe → la suite ne tournera plus. Identifier vite.
- **`field.default = ...` callable** : Django essaie d'appeler le callable au moment de la migration. Préférer une data migration explicite si le default dépend du contexte.
- **`unique=True` ajouté plus tard** : crashe si doublons existants → script de nettoyage data en migration data avant.
- **Migrations divergentes entre branches** : si deux PR ajoutent une migration sur la même app, conflict. `python manage.py makemigrations --merge` génère un merge — toujours revoir.
- **`squashmigrations`** : utile mais sensible. Demander avant d'en lancer un.

## Modèles avec `django-simple-history`

Certains modèles trackent leur historique. Une migration sur ces modèles **modifie aussi la table historique** — vérifier que les opérations sont alignées (le fichier généré devrait contenir les deux). Ne pas désactiver `simple_history` pour contourner.
