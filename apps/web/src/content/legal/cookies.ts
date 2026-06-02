import type { LegalDoc } from "./types";

export const cookiesDoc: LegalDoc = {
  slug: "/cookies",
  title: "Politique relative aux cookies",
  description:
    "Quels cookies et données de stockage local Gamestackr utilise — et ce qu'il n'utilise pas.",
  updatedAt: "2026-06-02",
  intro:
    "Gamestackr n'utilise pas de cookies de tracking ni de mesure d'audience. Cette page détaille les seuls cookies déposés et leur finalité.",
  sections: [
    {
      id: "essentiels",
      heading: "Cookies strictement nécessaires",
      body: `Deux cookies httpOnly sont déposés lors de la connexion, uniquement sur l'application web :

| Cookie | Durée | Finalité |
|---|---|---|
| \`access_token\` | ~15 minutes | Token d'authentification (JWT) — requis pour chaque requête API |
| \`refresh_token\` | 7 jours | Renouvellement silencieux de l'\`access_token\` sans reconnexion |

Ces cookies sont :
- **httpOnly** : inaccessibles au JavaScript côté client (protection XSS).
- **SameSite=Lax** : non transmis lors des requêtes cross-site non explicites.
- **Strictement nécessaires** au sens des [lignes directrices cookies de la CNIL](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi) et de l'article 82 de la loi Informatique et Libertés.

**Ces cookies sont exemptés de consentement préalable.** Le bandeau d'information affiché est purement informatif, non bloquant.`,
    },
    {
      id: "absence-tracking",
      heading: "Absence de cookies de tracking",
      body: `Gamestackr ne dépose **aucun** des éléments suivants :

- Cookies de mesure d'audience (Google Analytics, Matomo, etc.)
- Cookies publicitaires ou de reciblage
- Cookies de partage sur les réseaux sociaux
- Tout autre traceur tiers à des fins d'analyse comportementale

Aucun consentement pour des cookies optionnels n'est donc sollicité.`,
    },
    {
      id: "stockage-local",
      heading: "Stockage local (non-PII)",
      body: `Pour améliorer votre expérience, Gamestackr utilise le stockage local du navigateur (localStorage) et, sur mobile, SecureStore et AsyncStorage. **Ces données ne contiennent aucune donnée personnelle identifiable.**

**localStorage (web)**

- Préférences d'affichage (thème, options visuelles)
- Jeux récemment consultés (identifiants anonymes)
- Recherches récentes (termes de recherche locaux)
- Progression de visionnage hors compte (anonyme, non synchronisée)

Ces données restent sur votre appareil et ne sont pas transmises à nos serveurs.

**Mobile (Expo)**

- **SecureStore** (chiffré via Keychain iOS / Keystore Android) : tokens JWT d'authentification.
- **AsyncStorage** : préférences non-PII (thème, préférences haptiques).`,
    },
    {
      id: "youtube",
      heading: "Cookies liés à YouTube",
      body: `Gamestackr intègre des vidéos via le domaine **youtube-nocookie.com**, qui limite le dépôt de cookies par Google tant que vous n'interagissez pas avec le lecteur.

Lorsque vous **lancez la lecture** d'une vidéo, YouTube / Google peut déposer des cookies sur votre navigateur (notamment pour mesurer les audiences YouTube, personnaliser les recommandations si vous êtes connecté à un compte Google). Ces cookies sont soumis à la [politique de confidentialité Google](https://policies.google.com/privacy) et aux [conditions d'utilisation de YouTube](https://www.youtube.com/t/terms).

Gamestackr n'a aucun contrôle sur ces cookies tiers.`,
    },
  ],
};
