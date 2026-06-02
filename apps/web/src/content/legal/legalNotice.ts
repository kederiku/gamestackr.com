import type { LegalDoc } from "./types";

export const legalNoticeDoc: LegalDoc = {
  slug: "/mentions-legales",
  title: "Mentions légales",
  description:
    "Informations légales sur l'éditeur et l'hébergeur du site Gamestackr, conformément à la LCEN.",
  updatedAt: "2026-06-02",
  sections: [
    {
      id: "editeur",
      heading: "Éditeur du site",
      body: `Gamestackr est un projet **personnel**, édité par un **particulier à titre non professionnel**, sans but lucratif (aucune activité commerciale, ni publicité, ni vente). Il n'y a donc ni raison sociale, ni SIRET, ni capital social.

- **Nom ou pseudonyme** : \`[À COMPLÉTER: nom/prénom ou pseudonyme]\`
- **Contact** : \`[À COMPLÉTER: e-mail de contact]\`

Conformément à l'article 6-III-2 de la LCEN, en tant qu'éditeur **non professionnel personne physique**, les coordonnées complètes (nom, adresse) peuvent ne pas être rendues publiques pour préserver la vie privée : elles ont été communiquées à l'hébergeur, qui pourra les transmettre sur réquisition de l'autorité judiciaire.`,
    },
    {
      id: "publication",
      heading: "Directeur de la publication",
      body: `Le directeur de la publication est l'éditeur du site lui-même (le particulier mentionné ci-dessus) : \`[À COMPLÉTER: nom/prénom ou pseudonyme]\`.`,
    },
    {
      id: "hebergeur",
      heading: "Hébergeur",
      body: `**o2switch**
SAS au capital de 100 000 €
RCS Clermont-Ferrand 510 909 807
222-224 boulevard Gustave Flaubert
63000 Clermont-Ferrand, France
Téléphone : 04 44 44 60 40
[https://www.o2switch.fr](https://www.o2switch.fr)

*(à vérifier sur les mentions légales publiées par o2switch avant mise en ligne)*`,
    },
    {
      id: "propriete",
      heading: "Propriété intellectuelle",
      body: `Le contenu éditorial du site Gamestackr (textes, captures d'écran, descriptions de jeux) est protégé par le droit d'auteur. Toute reproduction ou représentation, totale ou partielle, sans autorisation expresse de l'éditeur, est interdite.

Les vidéos accessibles via Gamestackr sont hébergées sur YouTube et appartiennent à leurs créateurs respectifs. Gamestackr n'est pas l'hébergeur de ces vidéos. Toute réclamation relative au contenu d'une vidéo doit être adressée à YouTube / Google.

Les marques, logos et noms de jeux vidéo sont la propriété de leurs éditeurs respectifs.`,
    },
  ],
};
