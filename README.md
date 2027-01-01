# gamestackr

Monorepo `gamestackr.com` — un backend Django + DRF, une app mobile Expo et une app web React (Vite). Toutes consomment la même API et partagent les types TypeScript via `@gamestackr/api-types`.

## Démarrer

```bash
make install         # crée les .env, lance uv sync + pnpm install
make api-up          # démarre MariaDB + Django dans Docker
make api-migrate
make api-superuser   # un compte pour tester le login
make api-seed        # 175 jeux + 28 genres + 90 franchises

# au choix selon la cible :
make mobile-start    # Expo dev server (i = iOS, a = Android)
make web-start       # Vite dev server (http://localhost:5173)
```

L'API tourne sur <http://localhost:8000>. Vérifier avec <http://localhost:8000/v1/docs/>.

## Architecture

```text
apps/
├── api/              Django 5.2, DRF et MariaDB 11
├── mobile/           Expo SDK 55, Expo Router et NativeWind
└── web/              React Router 7, rendu serveur Node et Tailwind 4
packages/
├── api-types/        Contrat TypeScript généré depuis OpenAPI
├── api-client/       Requêtes, clés de cache, favoris et progression
├── constants/        Valeurs communes, durées du cache et URL
└── utils/            Fonctions pures et composition des rangées d’accueil
```

### Où faire une modification ?

| Besoin | Point d’entrée | Contrôle associé |
|---|---|---|
| Ajouter une relation aux cartes de jeu | [Sérialiseur](apps/api/apps/catalogs/serializers/game.py) et [préchargements ORM](apps/api/apps/catalogs/queries/game_cards.py) | [Nombre de requêtes](apps/api/apps/catalogs/tests/test_query_count.py) |
| Modifier un modèle ou l’admin du catalogue | Même domaine dans [models/](apps/api/apps/catalogs/models/) et [admin/](apps/api/apps/catalogs/admin/) | [Registre et chemins des migrations](apps/api/apps/catalogs/tests/test_catalog_registration.py) |
| Changer les variantes d’image | [Traitement partagé](apps/api/apps/catalogs/image_processing.py) entre sauvegarde et reprise | Tests `test_image_processing.py` et `test_backfill_command.py` |
| Changer l’ordre des rangées | [Générateur commun](packages/utils/src/homeRows.ts) et `src/home/store.ts` de chaque application pour le nombre de rangées affichées | Suites `home-store` et `stores/home` |
| Ajouter un filtre du catalogue | [Requêtes partagées](packages/api-client/src/catalog/) et [clés de cache](packages/api-client/src/queryKeys.ts) | Tests web `catalogRoutes`, `routeData` et `home-ssr` |
| Changer les favoris ou la reprise | [Favoris](packages/api-client/src/favorites/), [visionnage](packages/api-client/src/watch/) et [migration au login](packages/api-client/src/localMigration.ts) | Tests des hooks et des lecteurs des deux applications |

### Frontières des modules

- Chaque application accède aux packages déclarés par leur nom public, par exemple `@gamestackr/api-client`. Un import relatif reste dans son propre espace de travail. [Le contrôle des imports](scripts/workspace-boundaries.test.mjs) analyse les sources avec TypeScript lors de `pnpm check` et en CI.
- Les modules `src/auth`, `src/favorites` et `src/watch` adaptent les règles communes à leur plateforme. Le web utilise les cookies httpOnly et le stockage du navigateur. Le mobile conserve les jetons dans SecureStore et les collections locales dans AsyncStorage. À la connexion, chaque collection est effacée après la réussite de son envoi groupé. Une erreur laisse la collection en place.
- Les routes vidéo gardent l’URL et la navigation. Les écrans et le cycle de lecture vivent dans [watch côté web](apps/web/src/watch/) et [watch côté mobile](apps/mobile/src/watch/). Les événements tardifs doivent rester associés à l’épisode quitté.
- Les [loaders web](apps/web/src/lib/routeData.ts) créent un client TanStack Query par chargement. Le [cache SSR](apps/web/src/ssr/publicFetch.ts) est réservé aux réponses publiques. Les données de compte passent par le client authentifié. Voir aussi le [déploiement Node et Passenger](deploy/o2switch/README-web-ssr.md).
- Django conserve les imports `catalogs.models` et `catalogs.admin`. Les fonctions `upload_to` utilisées par les migrations restent définies dans [models/__init__.py](apps/api/apps/catalogs/models/__init__.py).

## Workflow quotidien

| Commande | Effet |
|---|---|
| `make help` | liste toutes les cibles, regroupées par section |
| `make api-up` / `api-down` | start / stop des conteneurs |
| `make api-migrate` / `api-test` | migrations / tests Django |
| `make api-seed` | seed du catalogue (175 jeux) |
| `make mobile-start` | dev server Expo |
| `make web-start` | dev server Vite (`http://localhost:5173`) |
| `make web-build-check` | compile et vérifie le rendu SSR local sans accès réseau |
| `make web-build` | compile pour l’URL d’API indiquée par `VITE_API_URL` |
| `make gen-types` | régénère `@gamestackr/api-types` depuis le backend |
| `make web-test` / `make mobile-test` | Vitest et Jest |
| `make web-typecheck` / `make mobile-typecheck` | vérification TypeScript des applications et packages consommés |
| `make lint` / `make format-check` | Biome, limites des imports et Ruff |

## Pièges connus

- **Device physique mobile** : `localhost` ne fonctionne pas, mettre l'IP du Mac dans `apps/mobile/.env` (`EXPO_PUBLIC_API_URL`).
- **Émulateur Android** : utiliser `http://10.0.2.2:8000`.
- **Web cookies** : `CORS_ALLOWED_ORIGINS=*` est incompatible avec credentials. Lister explicitement l'origine (déjà fait : `http://localhost:5173` en dev).
- **Après changement d'API** : `make gen-types` puis redémarrer le TS server de ton IDE.

## Plus loin

- [`apps/api/README.md`](apps/api/README.md) — backend Django
- [`apps/mobile/README.md`](apps/mobile/README.md) — mobile Expo
- [`apps/web/README.md`](apps/web/README.md) — web Vite
- [`packages/api-client/README.md`](packages/api-client/README.md) — requêtes et hooks communs
- [`packages/api-types/README.md`](packages/api-types/README.md) — codegen

## Privacy & RGPD

Les textes légaux sont servis par l'API Django (`legal.LegalDocument`, éditables dans l'admin) et rendus côté web par `<LegalPage docKey=… />` :

| Route | `docKey` |
|---|---|
| `/confidentialite` | `privacy` |
| `/mentions-legales` | `legal_notice` |
| `/cgu` | `terms` |
| `/cookies` | `cookies` |

**Endpoints droits utilisateur (API)**

| Endpoint | Effet |
|---|---|
| `POST /v1/auth/register/` | Inscription (compte **inactif** jusqu'à vérification e-mail) + acceptation CGU/confidentialité |
| `POST /v1/auth/verify-email/` | Active le compte via le token reçu par e-mail (double opt-in) |
| `POST /v1/auth/resend-verification/` | Renvoie l'e-mail de vérification (anti-énumération) |
| `PATCH /v1/me/` | Rectification du profil |
| `DELETE /v1/me/` | Suppression du compte et de toutes les données (cascade) |
| `GET /v1/me/export/` | Export JSON des données (portabilité) |
| `POST /v1/me/terms-acceptance/` | Enregistrement d'une acceptation de version de CGU |

**Sous-traitants**

| Sous-traitant | Rôle | UE |
|---|---|---|
| o2switch | Hébergement web + MariaDB + Redis | Oui (France) |
| Sentry | Monitoring d'erreurs (`send_default_pii=False`) | Oui (région EU) |
| YouTube / Google | Lecture vidéos intégrées (mode nocookie) | Non (USA — DPF + CCT) |

Données stockées en France/UE. Aucun tracker ni cookie publicitaire.

Documents internes de conformité : [`docs/legal/`](docs/legal/).
