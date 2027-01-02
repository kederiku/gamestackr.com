# Accessibilité de GameStackr

Les [31 routes](../../../apps/web/src/routes.ts) ont été ouvertes à **390 × 844** et **1 280 × 800 px**. Les 62 vues finales ont un titre de niveau 1 unique, la bonne destination et aucune barre de défilement horizontale à l’échelle de la page. Axe-core 4.13.0 n’a signalé aucune violation sur ces vues. Le catalogue a aussi été contrôlé en grille sur les deux formats.

## Vérifications dans le navigateur

Pour chaque fenêtre, Tab puis Entrée sur « Aller au contenu » mène au contenu principal des 27 pages avec navigation partagée. Les quatre écrans d’accès au compte commencent par le lien d’accueil puis le premier champ. À l’étape suivante, le contrôle ciblé a été inspecté dans le navigateur pour vérifier son contour et sa position.

| Parcours | Vérifications complémentaires |
| --- | --- |
| Accueil et Ma file | Après chargement, Pause précède la sélection du jeu et le lien de fiche. Les flèches changent le jeu et le nom du lien. Dans la rangée de 18 jeux, Suivant puis Tab atteint la première nouvelle carte. En passant de 1 280 à 390 px, la carte active reste visible. La file vide permet de revenir au catalogue. |
| Recherche et catalogue | Ctrl + K, Échap et retour à la carte d’origine. Entrée sans sélection rejoint les résultats du catalogue déjà ouvert. Une suggestion choisie à la flèche ouvre la fiche. Contrôle du tri, des vues, des deux poignées d’année sur ordinateur et du panneau de filtres sur mobile. |
| Genres, tags, plateformes, franchises, studios et classifications | Tabulation depuis le fil d’Ariane vers les champs et les premières entrées. Sur Studios, le lien d’évitement rejoint la première lettre disponible. Le bouton A–Z mobile s’ouvre et se ferme avec Échap. Les six types de fiches conservent leur titre et leurs liens. |
| Jeu, créateur et épisode | Depuis Détails, Entrée cible la section puis Tab rejoint le tag. Sur le créateur, la liaison vers la chaîne et les commandes de tri sont accessibles. Le raccourci du lecteur rejoint l’épisode courant. Le dialogue de signalement boucle dans les deux sens et rend le focus à la fermeture. |
| Profil, historique et paramètres | Accès aux destinations du profil et aux champs de réglage. Dans l’historique, les flèches, Début et Fin changent d’onglet sans sortie du groupe. |
| Connexion, inscription, vérification d’adresse et mot de passe oublié | Parcours des commandes disponibles à l’ouverture, des champs, des boutons de visibilité et des liens de retour, sans saisie de secrets. |
| Contact | Tab atteint les quatre champs puis Envoyer. Avec le profil fictif et un message vide, la validation locale annonce l’erreur et ramène le focus au message. |
| Confidentialité, mentions légales, CGU et cookies | Accès au sommaire compact ou à son premier lien selon la largeur. Dans les CGU, Échap referme le sommaire mobile. L’activation du lien atteint la section dans les deux formats. |
| Page inconnue | Le premier lien du contenu revient à l’accueil. |

### Situations à rejouer lors d’une modification

1. En fin de catalogue sur mobile, fermer le bandeau des cookies au clavier. Vérifier le retour au pied de page et l’apparition du second bouton Filtres. Ouvrir ce dernier, passer à 844 × 390 et appuyer sur Échap. Le titre Catalogue doit réapparaître sous l’en-tête. Le haut du titre a été mesuré à 85 px après correction, contre −100 px avant.
2. Dans une rangée plus large que l’écran, activer Suivant puis Tab. Quelques pixels de la carte précédente peuvent dépasser sans devenir un arrêt clavier. Réduire la largeur sur une carte éloignée et contrôler qu’elle garde le focus.
3. En mode liste, parcourir les titres du catalogue. « Résultats du catalogue » doit se trouver entre le titre de page et les titres des jeux. Contrôler aussi les titres de la file et de l’historique vides.

## Contrastes et limites

Les [tests des couleurs](../../../apps/web/src/tests/lib/designTokens.test.ts) vérifient cinq surfaces de référence, les actions principales et destructives et le voile du panorama sur une image blanche. Le contraste de la bordure de champ sur le fond actif passe de **2,79 à 3,38 pour 1**. Le texte secondaire le plus discret prévu pour ce fond atteint **5,33 pour 1**. Le texte sombre des actions citron atteint **14,62 pour 1**.

L’analyse automatique a laissé des contrôles de contraste à examiner sur l’accueil, le studio, le jeu, le créateur et le lecteur. Les panoramas, les commandes de sélection et les miniatures ont été revus visuellement. Les numéros d’épisode et les durées ont un fond sombre indépendant de la vignette.

Le navigateur utilisait des fenêtres redimensionnées, des données fictives et une API locale simulée. La vérification porte sur les états observés. Elle exclut le contenu interne de YouTube, les envois réels, la restitution vocale par un lecteur d’écran et les essais sur appareils physiques. Elle ne constitue pas une certification WCAG.

Les commandes `make web-test`, `make web-typecheck`, `make lint` et `make web-build-check` couvrent les tests du dépôt et le rendu serveur. L’inspection en navigateur et les contrôles axe ont été effectués séparément.
