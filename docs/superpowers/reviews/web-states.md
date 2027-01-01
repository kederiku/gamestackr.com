# Chargements et retours utilisateur de GameStackr

Les [31 routes web](../../../apps/web/src/routes.ts) ont été ouvertes à **390 × 844** et **1 280 × 800 px** dans le navigateur local. La revue complète les contrôles de [mise en page](web-design-responsive.md) et de [mouvement](web-motion.md). Elle cible les changements d’état avec les [composants partagés](../../../apps/web/DESIGN.md).

## Parcours observés sur les deux formats

| Pages | Contrôles effectués |
| --- | --- |
| Accueil, catalogue, Ma file | Chargement des listes, panne, file vide et catalogue vide. Une recherche sans résultat propose de retirer les filtres. Après effacement, les deux jeux du scénario réapparaissent. |
| Genres, tags, plateformes, franchises, studios et classifications | Vérification des six répertoires sans contenu et en panne. Les états vides citent leur catégorie. Une panne propose une relance. |
| Fiches des six catégories | Le titre et les informations déjà reçues restent présents pendant le chargement des jeux. Une panne du studio laisse ses statistiques visibles. Les fiches sans jeu proposent d’explorer le catalogue. |
| Jeu, créateur, épisode | Vérification des erreurs de playlists, de la disponibilité des commandes et du lecteur bloqué. Sur la fiche jeu, un signalement sans catégorie ramène le focus au premier choix. |
| Profil, historique, paramètres | Une session indisponible donne accès à « Réessayer ». Après rétablissement simulé, le profil réapparaît sans connexion supplémentaire. Vérification du champ de confirmation lors du changement d’adresse, puis de sa disparition après retour à l’adresse d’origine. |
| Connexion, inscription, vérification d’adresse, mot de passe oublié | Inspection des formulaires et de leurs commandes inactives. Après échec de la demande d’un code, l’adresse saisie reste disponible. |
| Contact | Un message vide produit une erreur au niveau du champ. Après un échec simulé, le texte est conservé. Lors du second essai, « Envoi… » bloque le double envoi puis une confirmation remplace le formulaire. |
| Confidentialité, mentions légales, CGU, cookies | Vérification des emplacements réservés, du message « Document indisponible » et du retour du contenu avec son sommaire. |
| Page inconnue et fiche de jeu absente | Accès à l’accueil. Une fiche absente propose aussi le catalogue. Une indisponibilité temporaire propose de rafraîchir la page. |

Dans la recherche globale, la requête « hollow » a donné des jeux, des créateurs et des franchises pendant une panne du service des studios. Après rétablissement et clic sur « Réessayer », Team Cherry a rejoint les résultats. Le texte saisi est resté en place.

## Scénarios complémentaires automatisés

- [Session expirée](../../../apps/web/src/tests/components/Header.test.tsx) et [relecture du profil](../../../apps/web/src/tests/routes/_protected.test.tsx). Distinguer une panne d’un refus. Garder les codes de secours accessibles pendant une panne temporaire après activation de la double authentification.
- [Ma file](../../../apps/web/src/tests/hooks/favoritesCache.test.tsx) et [historique](../../../apps/web/src/tests/hooks/watchSessionsCache.test.tsx). Empêcher une opération refusée de réintroduire les données du compte précédent.
- [Paramètres](../../../apps/web/src/tests/routes/profile.settings.test.tsx) et [suppression du compte](../../../apps/web/src/tests/hooks/accountCache.test.tsx). Vérifier le brouillon, le mot de passe exigé pour modifier l’adresse et l’absence de suppression différée hors ligne.
- [Lecteur](../../../apps/web/src/tests/hooks/useYouTubePlayer.test.tsx). Simuler un échec du script, un démarrage sans réponse, une relance et une réponse tardive.

## Périmètre

Les données sont fictives et les réponses de l’API sont simulées localement. Les deux tailles correspondent à des fenêtres de navigateur. Les essais ne couvrent pas les appareils physiques ni chaque combinaison de panne sur chaque route. Les envois réels, la gestion d’un compte réel et la lecture YouTube externe sont exclus de ce contrôle. Le navigateur peut afficher son propre cadre gris si le contenu externe est bloqué. La commande de relance reste alors disponible sous le lecteur.
