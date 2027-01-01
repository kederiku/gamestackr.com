# Architecture de GameStackr

La refonte doit permettre de changer une règle métier une seule fois, de retrouver son implémentation à partir de la fonctionnalité et de tester ses effets depuis les points d'entrée existants. La référence est le commit `6d60f9c` de `main`.

## Choix de structure

Une réorganisation globale par couche imposerait de déplacer les entrées découvertes par Django, Expo et React Router. Une simple redistribution des fichiers laisserait deux implémentations de plusieurs règles métier. Le choix retenu consiste à conserver les applications et les packages actuels et à en extraire les modules par domaine, avec un commit réversible par changement cohérent.

- Dans Django, le catalogue reste une seule application. Les lectures des cartes de jeu sont indépendantes de DRF. La fabrication des variantes d'image est commune au modèle et à la commande de reprise. Le traitement des changements de nom et du statut reste chez chaque appelant. Modèles et administration se répartissent par domaine, avec des imports publics stables et les anciens chemins utilisés par les migrations.
- Le web et le mobile partagent le calcul des rangées d'accueil dans `utils`, les règles des favoris, du visionnage et de la conversion au login dans `api-client`. Les adaptateurs de plateforme gardent la gestion de session, les clés, la persistance, l'hydratation et les événements. La reprise anonyme garde dix épisodes pendant quatorze jours et un épisode terminé le reste jusqu'à réinitialisation. Une réponse positive à l’envoi du lot déclenche la purge de la collection locale, même si le serveur ignore une cible invisible. Un échec conserve la collection.
- Les routes des lecteurs conservent leurs paramètres et leur navigation. L'affichage et les effets de lecture ont des modules dédiés. Côté web, les données publiques en SSR utilisent un transport distinct, un cache limité aux réponses publiques et un client de requêtes par chargement. Les composants et leurs données restent hydratables.
- Les packages partagés ne dépendent d'aucune application. Les imports entre espaces de travail passent par leurs exports publics. Les tests de contrat, les builds et les vérifications de dépendances protègent cette organisation.

## Invariants et portée

Préserver URL, JSON, ordre des listes, clés de cache, formats persistés, règles d'accès, métadonnées SEO et rendu. Conserver JWT mobile, cookies web et absence de jeton SSR dans le bundle public. Les mécanismes de connexion, les dépendances, les fichiers natifs générés et le schéma de base restent inchangés. Les deux erreurs TypeScript initiales de navigation mobile doivent disparaître sans conversion de type forcée.

Les tests ciblés précèdent les contrôles d'ensemble. Le résultat doit passer pytest sur MariaDB, Vitest, Jest, les deux compilations TypeScript, la construction SSR, le lint et le formatage. Vérifier la détection des migrations et régénérer les types OpenAPI pour comparer le contrat. Une revue indépendante doit rechercher les régressions sur le diff complet avant livraison de la branche locale.
