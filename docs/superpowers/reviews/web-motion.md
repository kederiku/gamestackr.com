# Revue des interactions de GameStackr

Cette passe complète [la revue des 31 routes](web-design-responsive.md). Elle suit les parcours où une commande change d’état, disparaît ou déplace le focus. Les [règles de mouvement](../../../apps/web/DESIGN.md#motion) précisent les durées et les composants à réutiliser.

## Du mode grille au mode liste

Captures du catalogue à 1 000 × 760 px. Chaque série comporte sept images, à lire de gauche à droite puis de haut en bas.

| Mouvement standard | Mouvement réduit |
| --- | --- |
| ![Le fond glisse vers la droite et la liste devient citron](grid-list-motion.png) | ![Le nouvel état apparaît sur la première image après le clic](grid-list-reduced.png) |
| La couleur change en 140 ms et le fond parcourt 44 px en 200 ms. | Aucune animation enregistrée. L’état final est identique. |

La revue indépendante conclut **ship** pour cette transition. Les deux cibles de 44 × 44 px restent en place. Les six alertes de variation de hauteur correspondent aux conteneurs des résultats. La liste prend environ 722 px de plus que la grille sur cet échantillon. La mesure porte sur le sélecteur. La capture chronométrée du panorama n’a pas abouti.

## Parcours vérifiés dans le navigateur

Les largeurs de 320, 390 et 1 280 px sont simulées dans le navigateur local.

| Parcours | Vérification |
| --- | --- |
| Accueil, ordinateur | Sélection directe d’un jeu, flèches, retour au début et pause manuelle. |
| Catalogue, mobile et ordinateur | Ouverture du panneau sur mobile, sélection d’un genre et retour au bouton Filtres. Au clavier, retirer deux filtres successivement déplace le focus vers le second puis vers le titre. Sur ordinateur, Tab ferme le tri et rejoint le premier groupe de filtres. |
| Recherche et créateur | Sur ordinateur, saisir « Neon », sélectionner le résultat avec la flèche et valider avec Entrée. La touche Fin choisit Durée. À 320 px, développement d’une série de 15 vidéos. La suppression de la recherche récente ramène au champ. |
| Studio et fiche jeu | À 320 px, le tri Anciens place 1990–1999 en tête sur la fiche Nintendo. Effacer une recherche rend le focus au champ. Sur ordinateur, la navigation au clavier place Détails sous les deux barres fixes. |
| Signalement | Sur mobile, Échap rend le focus au déclencheur. Sur ordinateur, Maj+Tab depuis la deuxième catégorie rejoint Envoyer et Tab revient à la catégorie cochée. Aucun envoi. |
| File et lecteur, mobile | Ajout puis retrait d’un jeu en visiteur. Le retrait du dernier jeu mène au catalogue via le lien de l’état vide. Un épisode ajouté reste marqué après un aller-retour sur le suivant. Retrait du favori de test. |
| Historique, compte simulé | Ouverture de la confirmation sur ordinateur puis annulation sur mobile. Les flèches déplacent la sélection dans le menu. Le bouton de la ligne suivante reste derrière le menu ouvert. Échap revient au déclencheur. |
| Connexion et réinitialisation | Sur ordinateur, « Afficher le mot de passe » devient « Masquer le mot de passe ». Sur les deux formats, « J’ai déjà un code » affiche la seconde étape et place le focus dans le champ e-mail vide. Aucun code demandé. |

## Limites et contrôles complémentaires

Les pages privées utilisent une API locale de démonstration en lecture seule. La vidéo YouTube de l’exemple était indisponible. Le changement d’épisode et le marque-page ont été testés indépendamment de la lecture du flux.

Les tests automatisés couvrent notamment le balayage tactile simulé, l’arrêt de la progression hors écran, le changement de préférence de mouvement pendant la pause, la confirmation en attente et l’échec d’une sauvegarde après un changement de jeu. Aucun essai sur téléphone physique.
