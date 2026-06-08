# Politique de conservation des données

Dernière mise à jour : 2026-06-02

Ce document mappe chaque catégorie de donnée à sa durée de conservation et au mécanisme technique d'expiration ou de suppression. Il doit rester synchronisé avec les crons configurés sur o2switch.

---

## Tokens d'authentification

| Donnée | Durée | Mécanisme |
|---|---|---|
| `access_token` (cookie web / JWT mobile) | ~15 minutes | Expiration embarquée dans le payload JWT (`exp`) |
| `refresh_token` (cookie web / SecureStore mobile) | 7 jours | Expiration JWT + cron `flushexpiredtokens` (djangorestframework-simplejwt) |

**Cron recommandé — tokens expirés :**

```bash
# o2switch crontab — toutes les heures
0 * * * * /chemin/vers/venv/bin/python /chemin/vers/manage.py flushexpiredtokens
```

---

## Sessions Django admin

| Donnée | Durée | Mécanisme |
|---|---|---|
| Sessions Django (admin) | `SESSION_COOKIE_AGE` (défaut Django : 2 semaines) | Expiration + cron `clearsessions` |

**Cron recommandé — sessions expirées :**

```bash
# o2switch crontab — quotidien à 3h
0 3 * * * /chemin/vers/venv/bin/python /chemin/vers/manage.py clearsessions
```

---

## Données utilisateur

| Donnée | Durée | Mécanisme |
|---|---|---|
| Compte (e-mail, nom, mot de passe haché) | Jusqu'à suppression explicite par l'utilisateur, ou `[À COMPLÉTER: durée d'inactivité, ex. 24 mois]` d'inactivité | `DELETE /v1/me/` (suppression cascade) + tâche périodique sur comptes inactifs `[À COMPLÉTER: implémenter]` |
| Compte **jamais vérifié** (e-mail non confirmé, double opt-in) | 7 jours après inscription | Cron `purge_unverified_accounts` (supprime `is_active=False` > N jours) |
| Historique de visionnage et progression | Lié au cycle de vie du compte | Suppression en cascade (`on_delete=CASCADE`) au `DELETE /v1/me/` |

**Politique comptes inactifs :** `[À COMPLÉTER: définir la durée d'inactivité déclenchant la suppression ou l'anonymisation, ex. 24 mois sans connexion. Prévoir une notification e-mail préalable à la suppression.]`

---

## Logs serveur

| Donnée | Durée | Mécanisme |
|---|---|---|
| Logs Apache / Nginx (IP, user-agent, horodatage) | `[À COMPLÉTER: durée, ex. 12 mois]` | Rotation logrotate sur o2switch `[À COMPLÉTER: configurer]` |

---

## Monitoring Sentry

| Donnée | Durée | Mécanisme |
|---|---|---|
| Traces d'erreur (sans PII) | Selon la politique de rétention du projet Sentry | Configurable dans l'interface Sentry (Project Settings → Data Retention) |

Rappel : `send_default_pii=False` — aucune PII transmise à Sentry.

---

## Stockage local client (non-PII)

Ces données ne transitent pas sur les serveurs Gamestackr. Elles sont sous le contrôle de l'utilisateur.

| Donnée | Support | Durée |
|---|---|---|
| Préférences d'affichage, recherches récentes, jeux récemment vus | localStorage (web) | Jusqu'à nettoyage du navigateur ou désinstallation |
| Préférences (thème, haptiques) | AsyncStorage (mobile) | Jusqu'à désinstallation de l'app |
| Tokens JWT chiffrés | SecureStore (mobile) | Jusqu'à déconnexion ou désinstallation |

---

## Checklist de synchronisation

Avant toute mise en ligne ou modification des durées :

- [ ] Les durées `[À COMPLÉTER]` sont renseignées et cohérentes avec le contenu de `legal.LegalDocument` (admin Django / seed `apps/api/apps/legal/`).
- [ ] Les crons `flushexpiredtokens` et `clearsessions` sont configurés sur o2switch.
- [ ] La rotation des logs est configurée sur le serveur.
- [ ] La durée de rétention Sentry est configurée dans l'interface projet.
- [ ] Le registre des traitements ([registre-traitements.md](./registre-traitements.md)) est mis à jour en conséquence.
