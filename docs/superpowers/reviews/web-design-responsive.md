# Revue visuelle du site GameStackr

La revue couvre les 31 routes de [la configuration web](../../../apps/web/src/routes.ts), page d’erreur comprise. Chaque modèle a été ouvert dans un navigateur en format téléphone et ordinateur. Les pages dynamiques ont été vérifiées sur des exemples du catalogue local. Les observations et les volumes ci-dessous sont propres à ce jeu de données.

Les deux formats de référence sont 390 × 844 et 1 280 × 800 px. Les vérifications complémentaires à 320 px, 1 024 px et 1 280 × 720 ciblent les titres longs, les commandes, les filtres et les formulaires. Ces dimensions ont été simulées dans le navigateur.

## Découverte et lecture

| Page | Sur téléphone | Sur ordinateur |
| --- | --- | --- |
| Accueil `/` | Les trois actions du panorama restent côte à côte à 320 px. L’ouverture de la fiche porte une flèche. | Le nom de la série différencie les playlists. La durée correspond à la fiche, à la minute près. |
| Catalogue `/browse` | Le panneau de filtres permet de rejoindre les répertoires. La grille et la liste gardent les mêmes illustrations. | Le compteur près du titre précise qu’il reste des résultats, par exemple « 20+ jeux ». La colonne de filtres reste distincte de la grille. |
| Jeu `/games/:slug` | Sur *The Master Trials*, le titre prend trois lignes à 320 px. La commande « Let's Play » garde son nom accessible complet. Le retour mène au catalogue en accès direct. | Le fil d’Ariane reste sur une ligne. Le titre original a un libellé et la commande de lecture mène à la section des trois playlists. |
| Créateur `/creators/:slug` | Sur Neon Quest, la première liste commence environ 180 px plus haut. Deux séries sont visibles dès l’ouverture. | La recherche et le tri se rapprochent du titre de la liste de 66 playlists. La durée reste lisible parmi les quatre statistiques. |
| Ma file `/favorites` | Un raccourci vers les vidéos évite de traverser les six jeux du scénario mixte. Les vignettes voisines diffèrent. | Les jeux et les vidéos ont chacun leur format. La file en chargement ne signale plus prématurément une liste vide. |
| Lecteur `/playlists/:id/videos/:youtubeId` | Passage de l’épisode 1 au 2 vérifié à 320 px. Les actions secondaires occupent une deuxième rangée. | Les commandes précédent et suivant sont au-dessus du lecteur. Les six miniatures grises du lot 514 sont remplacées par six repères d’épisode. |

La recherche globale a fait l’objet d’un essai supplémentaire. Avec « Zelda », la coupe sur une ligne masquait la partie distinctive des noms. À 390 px, les sept titres et la franchise sont désormais lisibles ensemble. À 1 024 px, le libellé court « Rechercher… » laisse de la place au raccourci clavier. La sélection, l’effacement, la fermeture et le retour depuis une fiche rechargée ont été vérifiés.

## Répertoires et catégories

| Page | Sur téléphone | Sur ordinateur |
| --- | --- | --- |
| Genres `/genres` | Deux colonnes et un filtre raccourcissent la liste des 28 genres. | Les pictogrammes permettent de repérer un genre dans la grille. |
| Tags `/tags` | Les étiquettes à largeur variable réduisent la hauteur de la page d’environ 2 960 à 1 710 px. | Chaque étiquette associe nom et nombre de jeux. La recherche met à jour le total. |
| Plateformes `/platforms` | Les appareils sont groupés sur deux colonnes. | Les pictogrammes distinguent les types connus. Le groupe « Autres » sort du décompte des fabricants. |
| Classifications `/age-ratings` | Les codes permettent de distinguer les 21 entrées au premier regard. | La recherche et les groupes par organisme remplacent une suite de boucliers identiques. |
| Franchises `/franchises` | L’alphabet, auparavant coupé, est accessible par une grille A–Z. | Les 27 entrées de navigation tiennent dès 1 024 px. Les rangs du classement suffisent à repérer les lignes sans logo. |
| Studios `/studios` | Le choix de N déplace le focus sur la bonne section. Échap ferme la grille et ramène au bouton. | L’alphabet rejoint le champ de recherche sans couper les dernières lettres. Les initiales répétées ont été retirées. |
| Genre `/genres/action` | Le pictogramme éclair distingue le genre du tag homonyme. | Après quatre chargements, la grille contient 82 jeux distincts sur 82 annoncés. Elle en annonçait 89 avant correction. |
| Tag `/tags/action` | Le pictogramme d’étiquette identifie la sélection de 124 jeux. | Une suite de résultats peut être chargée au clavier. Une erreur laisse la grille en place et propose un nouvel essai. |
| Plateforme `/platforms/xbox-series` | Le nom Xbox Series X\|S garde sa place au-dessus des informations fabricant, année et total. | Le titre et les métadonnées restent proches de la grille. Le compteur concerne les jeux consultables. |
| Classification `/age-ratings/cero-a` | L’intitulé CERO A (All Ages) tient en entier avec son pictogramme à 390 px. | Le nombre de jeux distincts tient compte de la relation entre jeux et classifications. |
| Franchise `/franchises/final-fantasy` | Le signe et le titre partagent une ligne. Le début de la grille remonte d’environ 120 px. | Le total passe de 18 à 13 jeux publics. La période de sortie utilise le même ensemble. |
| Studio `/studios/nintendo` | Les trois statistiques tiennent en ligne, les premières jaquettes sont visibles. La liste de décennies reste défilable. | Le titre, les liens, les statistiques et les commandes de tri précèdent directement les jeux. |

## Accès et espace personnel

| Page | Sur téléphone | Sur ordinateur |
| --- | --- | --- |
| Connexion `/login` | Le mot de passe vide ne ressemble plus à une saisie masquée. La commande de visibilité mesure 44 px. | La scène illustrée reste dégagée à côté du formulaire. Le champ garde son libellé pendant la saisie. |
| Inscription `/register` | Le premier écran indique la première des deux étapes. | À 1 280 × 720, le lien vers la connexion tient dans le premier écran avec le formulaire. |
| Vérification `/verifier-email` | Le champ indique le format attendu sans afficher de faux code. | L’étape finale reprend les repères visuels de l’inscription. |
| Mot de passe oublié `/mot-de-passe-oublie` | L’accès « J’ai déjà un code » est identifiable sans parcourir le texte. | L’envoi et l’utilisation du code reprennent la présentation commune des étapes. |
| Profil `/profile` | Les entrées du compte restent accessibles depuis le menu compact. | La cible de l’avatar est agrandie et le menu reste aligné sur le bouton. |
| Historique `/profile/history` | Le menu d’action reste associé à l’épisode. La commande d’effacement prend moins de hauteur. | Les actions sont centrées sur les lignes et les filtres restent visibles. |
| Paramètres `/profile/settings` | Les boutons de visibilité sont indépendants pour chaque mot de passe. | Le formulaire de changement de mot de passe reprend les libellés, aides et états d’erreur de l’accès au compte. |

## Aide, documents et erreur

| Page | Sur téléphone | Sur ordinateur |
| --- | --- | --- |
| Contact `/contact` | Le bouton d’envoi est visible plus tôt à 390 px. | Les deux colonnes conservent les coordonnées à côté du formulaire. |
| Confidentialité `/confidentialite` | Le sommaire de dix entrées se replie pour laisser voir le début du texte. | La colonne de navigation reste accessible au défilement. Le titre ciblé prend la couleur d’accent. |
| Mentions légales `/mentions-legales` | La lecture commence sous le sommaire compact. | Même largeur de lecture que les autres documents. Les valeurs éditoriales manquantes restent visibles. |
| Conditions `/cgu` | Le titre sur deux lignes et le sommaire replié laissent apparaître l’introduction. | Les huit entrées de navigation restent dans la colonne latérale. |
| Cookies `/cookies` | À 320 px, les identifiants `access_token` et `refresh_token` restent entiers dans le tableau de 288 px. | Les trois colonnes conservent un alignement naturel dans la zone de lecture. |
| Erreur 404 `/*` | L’illustration précède le texte et l’action pleine largeur. Composition conservée. | L’illustration et l’explication côte à côte fonctionnent avec la nouvelle navigation. |

## Portée de la vérification

- Les écrans privés et la file remplie ont été inspectés avec un compte fictif et des réponses locales isolées. Aucun compte réel n’a été modifié.
- Les vidéos de démonstration sont indisponibles chez YouTube. La navigation entre épisodes, le rendu des erreurs et les vignettes de remplacement ont pu être vérifiés. La lecture effective reste à confirmer sur une vidéo disponible.
- L’API locale contient des mentions « à compléter » dans les textes juridiques. Elles nécessitent les informations de l’éditeur.
- Les images de remplacement sont des [illustrations GameStackr](../art-web.md). Les visuels du catalogue restent prioritaires. Quand le genre manque ou que les illustrations du thème sont épuisées, la grille privilégie la variété.
