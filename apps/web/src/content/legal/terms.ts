import type { LegalDoc } from "./types";

export const termsDoc: LegalDoc = {
  slug: "/cgu",
  title: "Conditions générales d'utilisation",
  description:
    "Conditions d'accès et d'utilisation du service Gamestackr — catalogue de jeux vidéo et walkthroughs vidéo.",
  updatedAt: "2026-06-02",
  intro:
    "L'utilisation du site Gamestackr implique l'acceptation pleine et entière des présentes conditions.",
  sections: [
    {
      id: "objet",
      heading: "Objet",
      body: `Gamestackr est un service de catalogue de jeux vidéo proposant des walkthroughs vidéo intégrés depuis YouTube. Le service est accessible sur le site web et via l'application mobile.

Gamestackr est un **projet personnel édité par un particulier à titre non professionnel**, sans but lucratif : il est fourni gratuitement, « en l'état », sans aucune garantie de disponibilité ni engagement de service.`,
    },
    {
      id: "acces",
      heading: "Accès au service",
      body: `Le service est **gratuit**. La consultation du catalogue est possible sans inscription.

Les fonctions suivantes nécessitent la création d'un compte :
- Suivi de la progression de visionnage
- Historique des vidéos vues
- Paramètres personnalisés

L'accès est soumis à la disponibilité des infrastructures. Gamestackr se réserve le droit de suspendre le service pour maintenance, sans préavis obligatoire.`,
    },
    {
      id: "compte",
      heading: "Création et gestion du compte",
      body: `L'inscription est ouverte à toute personne physique majeure ou ayant l'autorisation parentale requise.

Lors de la création de compte, vous acceptez les présentes CGU et la [Politique de confidentialité](/confidentialite).

Vous êtes responsable de la confidentialité de vos identifiants. Toute utilisation du service depuis votre compte est réputée faite par vous.

Vous pouvez supprimer votre compte à tout moment depuis la page **Paramètres du compte** ([/profile/settings](/profile/settings)), sans délai ni justification. La suppression entraîne l'effacement définitif de vos données (historique, progression).`,
    },
    {
      id: "propriete",
      heading: "Propriété intellectuelle",
      body: `Le contenu éditorial du site (textes, interface, structure) est la propriété de l'éditeur de Gamestackr et protégé par le droit d'auteur.

Les noms, logos et visuels de jeux vidéo sont la propriété de leurs éditeurs respectifs. Leur présence sur Gamestackr s'inscrit dans un usage informatif.`,
    },
    {
      id: "contenu-tiers",
      heading: "Contenu tiers — vidéos YouTube",
      body: `Les vidéos accessibles via Gamestackr sont **hébergées par YouTube** et soumises aux [conditions d'utilisation de YouTube](https://www.youtube.com/t/terms) et à la [politique de confidentialité de Google](https://policies.google.com/privacy).

Gamestackr n'héberge pas ces vidéos et n'en est pas responsable. Toute réclamation relative à leur contenu (droit d'auteur, signalement) doit être adressée directement à YouTube / Google.`,
    },
    {
      id: "responsabilite",
      heading: "Responsabilité",
      body: `Le service est fourni **en l'état**, sans garantie de disponibilité continue. L'éditeur ne saurait être tenu responsable :

- des interruptions de service liées à l'hébergeur ou à des tiers,
- du contenu des vidéos hébergées par YouTube,
- des inexactitudes dans les informations du catalogue.

L'utilisateur est seul responsable de l'usage qu'il fait du service.`,
    },
    {
      id: "donnees",
      heading: "Données personnelles",
      body: `Le traitement des données personnelles est décrit dans la [Politique de confidentialité](/confidentialite).`,
    },
    {
      id: "droit-applicable",
      heading: "Droit applicable et juridiction",
      body: `Les présentes CGU sont soumises au **droit français**.

En cas de litige, les parties s'engagent à rechercher une solution amiable avant toute action judiciaire. À défaut d'accord, les tribunaux français compétents seront saisis.`,
    },
  ],
};
