# Performances et stabilité de GameStackr

## Comparaison des chargements

Les [31 routes](../../../apps/web/src/routes.ts) ont été ouvertes directement à **390 × 844** et **1 280 × 800 px**. Les 62 vues ont atteint leur destination avec un titre principal unique et sans débordement horizontal. Les deux seules alertes du contenu principal correspondaient à la page introuvable attendue.

Le tableau indique le poids des fichiers distincts de `/art/` demandés par la page pendant le relevé, en ko décimaux. Le cache peut réutiliser un fichier déjà chargé. Ces chiffres ne mesurent donc ni le trafic réseau réel ni le poids total de la page.

| Écran | Mobile avant → après | Ordinateur avant → après |
| --- | ---: | ---: |
| Accueil | 436 → 107 ko | 571 → 376 ko |
| Catalogue | 397 → 168 ko | 576 → 506 ko |
| Fiche Hollow Knight | 729 → 176 ko | 880 → 406 ko |
| Studio Team Cherry | 69 → 30 ko | 69 → 62 ko |
| Créateur | 39 → 6 ko | 39 → 6 ko |
| Lecteur, vignette de secours | 332 → 15 ko | 332 → 15 ko |

La fiche de jeu conserve 17 liens dans sa rangée de suggestions. Le premier affichage demande huit jaquettes et le panorama. La suite se charge à l’approche du bord du carrousel. Sur la page d’accueil simulée, la réutilisation des jeux du serveur fait passer les appels du navigateur à l’API de neuf à huit. Quand le créateur ne couvre qu’un jeu, le filtre inutile disparaît et les appels passent de quatre à trois.

## Déplacements visibles

Somme des entrées `layout-shift` sans interaction récente, jusqu’à 850 ms après l’événement `load`. Les valeurs sont arrondies à trois décimales. Le seuil de 0,1 sert de repère local pour repérer les écrans à examiner.

| Écran | Mobile avant → après | Ordinateur avant → après |
| --- | ---: | ---: |
| Accueil | 0,404 → 0 | 0,215 → 0 |
| Catalogue | 0,547 → 0 | 0,338 → 0 |
| Ma file | 0,196 → 0 | 0,007 → 0 |
| Historique | 0,193 → 0 | 0,275 → 0 |
| Paramètres | 0,282 → 0,033 | 0,208 → 0 |
| Fiche studio | 0,081 → 0,067 | 0,002 → 0 |
| Créateur | 0,032 → 0,031 | 0,067 → 0,001 |
| Lecteur en erreur | 0,088 → 0 | 0,012 → 0 |
| Vues au-dessus de 0,1 | 6 → 0 | 4 → 0 |

La fiche studio mobile varie entre les passes selon le chargement des décennies et des jeux. Sur ordinateur, les CGU et les cookies atteignent 0,029 sur la dernière passe. Une rangée personnalisée remplie tardivement peut encore déplacer les sections suivantes. Après la rotation d’un jeu, une description très longue peut prendre une troisième ligne.

## Parcours et contrôles à reproduire

| Parcours | Contrôle complémentaire |
| --- | --- |
| Accueil | Laisser tourner le panorama puis choisir un onglet au clavier. Vérifier la cible du lien, la présence du marque-page et l’absence de consultation du compte à chaque rotation. |
| Recherche et catalogue | Rechercher « Zelda », ouvrir tous les résultats, basculer grille/liste, ouvrir les filtres mobiles, fermer avec Échap et suivre une fiche. Vérifier les miniatures et le retour du focus. |
| Genres, tags, plateformes, franchises, studios et classifications | Ouvrir les six index et un détail de chaque type. Comparer les cartes chargées à celles annoncées et vérifier les commandes après la réponse serveur. |
| Jeu, créateur et épisode | Avancer dans le carrousel puis utiliser Tab et Fin. Vérifier le chargement des dernières images, les filtres de playlists et la place du message de relance du lecteur. |
| Compte et accès | Ouvrir Ma file, le profil, l’historique, les paramètres, la connexion, l’inscription, la vérification d’adresse et le mot de passe oublié. Surveiller les déplacements pendant la vérification de session. |
| Contact, pages légales et page absente | Vérifier le titre, le sommaire quand il existe, la largeur du contenu et les actions disponibles. |

## Conditions et limites

- Comparaison entre `14d563b` et `d6da1eb` sur des compilations de production locales. La correction suivante, `9a7f44a`, concerne la rotation après le premier affichage. Elle a été contrôlée séparément sur l’accueil et par un test de changement de jeu.
- Navigateur redimensionné, API de test locale avec 18 jeux, compte fictif et accès anonyme pour les écrans d’authentification. Délais ajoutés de 125 ms pour l’API et de 85 ms pour les illustrations. Le lecteur YouTube externe était bloqué pour contrôler la gestion de l’erreur.
- Mesures de chargement en navigation directe. Le premier banc d’essai en cadres intégrés signalait parfois un déplacement du document avant le premier affichage. Le relevé direct évite de mélanger ce signal avec les mouvements visibles. Ces observations ponctuelles ne permettent pas de conclure sur les Core Web Vitals en production ou les performances d’un téléphone physique.
- Sur le serveur de développement connecté à l’API locale, les visites anonymes répétées ont déclenché des réponses 429 lors du renouvellement de session. Le client web réutilise une réponse récente de session 401 ou 429 pendant 30 secondes au montage d’un composant. La relance manuelle reste disponible. La limite du serveur reste applicable, notamment entre plusieurs onglets ou lors de rechargements complets.
- Les tests de régression couvrent les images, les erreurs avant hydratation, les contrôles clavier, les filtres et les notifications tardives du défilement infini. Relancer `make web-test`, `make web-typecheck`, `make lint` et `make web-build-check` après une modification.

Voir aussi [les règles du design system](../../../apps/web/DESIGN.md) et [la génération des variantes WebP](../art-web.md).
