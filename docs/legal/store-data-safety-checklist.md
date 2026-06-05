# Store Data Safety — Checklist consoles

À remplir manuellement dans App Store Connect et Google Play Console avant toute soumission publique.
Dernière mise à jour : 2026-06-02

---

## App Store Connect — App Privacy

Section : **App Store Connect → Mon App → Confidentialité de l'app**

### Data Used to Track You

**Réponse : Non** — Gamestackr ne suit pas les utilisateurs sur des applications ou sites web tiers à des fins publicitaires.

### Data Linked to You

| Type de donnée | Catégorie App Store | Usage déclaré | Notes |
|---|---|---|---|
| Adresse e-mail | Contact Info → Email Address | App Functionality | Inscription, authentification |
| Activité dans l'app (vidéos vues, progression) | Usage Data → Other Usage Data | App Functionality | Historique de visionnage |

### Data Not Linked to You

| Type de donnée | Catégorie App Store | Usage déclaré | Notes |
|---|---|---|---|
| Identifiants de crash | Diagnostics → Crash Data | App Functionality | Sentry — PII désactivée (`send_default_pii=False`) |

### NSPrivacyCollectedDataTypes (app.json)

Vérifier la cohérence avec `apps/mobile/app.json` → `expo.ios.privacyManifests.NSPrivacyCollectedDataTypes` :

- [ ] `NSPrivacyCollectedDataTypeEmailAddress` présent
- [ ] `NSPrivacyCollectedDataTypeOtherUsageData` pour l'historique de visionnage (= type réellement déclaré dans `app.json`)
- [ ] Aucun type publicitaire déclaré

---

## Google Play Console — Data Safety

Section : **Google Play Console → Mon App → Contenu de l'application → Sécurité des données**

### Collecte de données

**Votre application collecte-t-elle des données ?** Oui.

**Votre application partage-t-elle des données avec des tiers ?** Oui (sous-traitants techniques).

### Tableau de déclaration

| Type de donnée | Collectée | Partagée avec | Facultatif pour l'utilisateur | Chiffrement en transit | Suppression possible |
|---|---|---|---|---|---|
| Adresse e-mail | Oui | o2switch (hébergement) | Non (requis pour le compte) | Oui (HTTPS) | Oui |
| Activité dans l'app (historique vidéos) | Oui | o2switch (hébergement) | Oui (fonctionne sans compte) | Oui (HTTPS) | Oui |
| Identifiants de crash (Sentry, sans PII) | Oui | Sentry (EU) | Non | Oui (HTTPS) | Non applicable |

### URL de suppression de compte

**⚠️ Google Play exige une URL publique vers la procédure de suppression, même si la suppression est disponible in-app.**

URL à déclarer : **https://gamestackr.com/confidentialite#droits**

Cette URL pointe vers la section « Vos droits » de la politique de confidentialité, qui explique comment supprimer son compte via `/profile/settings`.

- [ ] URL déclarée dans la console Google Play (section "Suppression de compte")
- [ ] La page est accessible sans connexion
- [ ] Le bouton "Supprimer mon compte" fonctionne bien dans l'app (`/profile/settings`)

### Chiffrement des données au repos

- Tokens JWT : chiffrés via SecureStore (Keychain iOS / Keystore Android).
- Base de données : sur serveur o2switch — `[À COMPLÉTER: confirmer si chiffrement at-rest activé sur MariaDB]`.

---

## Points de vérification transversaux

- [ ] La [Politique de confidentialité](https://gamestackr.com/confidentialite) est publiée et accessible publiquement.
- [ ] Les déclarations stores sont cohérentes avec le contenu de `legal.LegalDocument` (admin Django / seed `apps/api/apps/legal/`).
- [ ] Les déclarations stores sont cohérentes avec le [registre des traitements](./registre-traitements.md).
- [ ] En cas de nouveau traitement ou sous-traitant, mettre à jour les deux consoles.
