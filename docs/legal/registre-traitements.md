# Registre des traitements

RGPD art. 30 — Responsable du traitement : particulier (personne physique, projet personnel à but non lucratif) — `[À COMPLÉTER: nom/prénom ou pseudonyme]`
Dernière mise à jour : 2026-06-02

---

| Traitement | Finalité | Base légale | Catégories de personnes | Catégories de données | Destinataires / Sous-traitants | Transferts hors UE | Durée de conservation | Mesures de sécurité |
|---|---|---|---|---|---|---|---|---|
| **Gestion des comptes** | Création, authentification, gestion du profil utilisateur | Exécution du contrat (art. 6.1.b) | Utilisateurs inscrits | E-mail, nom d'utilisateur, mot de passe haché (PBKDF2) | o2switch (hébergement, UE) | Non | Jusqu'à suppression du compte ou `[À COMPLÉTER: durée d'inactivité, ex. 3 ans]` d'inactivité | Hachage PBKDF2, HTTPS, cookies httpOnly + SameSite=Lax, JWT SecureStore mobile |
| **Historique de visionnage** | Suivi de la progression et de l'historique des vidéos vues | Exécution du contrat (art. 6.1.b) / intérêt légitime (personnalisation, art. 6.1.f) | Utilisateurs inscrits | Identifiants de vidéos vues, temps de progression (secondes) | o2switch (hébergement, UE) | Non | Supprimé en cascade à la suppression du compte | Accès authentifié, données liées au compte uniquement |
| **Logs techniques** | Sécurité du service, débogage, détection d'incidents | Intérêt légitime (art. 6.1.f) | Tout visiteur (authentifié ou anonyme) | Adresse IP, user-agent, horodatage des requêtes | o2switch (hébergement, UE) | Non | `[À COMPLÉTER: durée de conservation des logs, ex. 12 mois]` | Accès restreint aux administrateurs, stockage sur infrastructure o2switch (France) |
| **Monitoring d'erreurs (Sentry)** | Détection et débogage des erreurs applicatives | Intérêt légitime (art. 6.1.f) | Utilisateurs rencontrant une erreur | Traces d'erreur applicative (stack trace, contexte technique) — **PII désactivée (`send_default_pii=False`)** | Sentry (sous-traitant, région EU) | Non (région EU configurée) | Selon politique de rétention Sentry (configurable) | `send_default_pii=False` — aucune PII transmise ; chiffrement en transit (HTTPS) |
| **Lecture vidéos YouTube intégrées** | Fourniture du contenu vidéo (walkthroughs) | Exécution du contrat (art. 6.1.b) | Utilisateurs visionnant une vidéo | Adresse IP, données de session Google (si connecté à Google) — données transmises directement à Google par le navigateur/app client | YouTube / Google (sous-traitant de fait) | **Oui — USA** (Data Privacy Framework + CCT Google) | Selon la politique de Google | Mode `youtube-nocookie.com` ; les données sont traitées par Google sous sa propre politique de confidentialité |

---

## Notes

- Ce registre doit être mis à jour à chaque ajout de traitement, de sous-traitant ou de modification de durée de conservation.
- Les durées marquées `[À COMPLÉTER]` doivent être décidées et documentées avant toute mise en ligne en production.
- Aucun DPO désigné (non obligatoire : pas de traitement à grande échelle ni de données sensibles). L'éditeur (le particulier) est le référent RGPD et tient ce registre à jour.
