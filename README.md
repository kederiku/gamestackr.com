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

```
apps/
├── api/              # Django 5.2 LTS + DRF + MariaDB 11 (Docker)
├── mobile/           # Expo SDK 55 + Expo Router + NativeWind
└── web/              # React Router 7 (framework mode, ssr:true) + React 19 + Tailwind 4 — serveur Node (express + @react-router/express) sous Passenger o2switch. Cf. [`deploy/o2switch/README-web-ssr.md`](deploy/o2switch/README-web-ssr.md).
packages/
└── api-types/        # types TS générés depuis l'OpenAPI
```

L'auth supporte deux mécanismes côté API :
- **Mobile** : Bearer token (header `Authorization`) stocké en `expo-secure-store`
- **Web** : cookie httpOnly + SameSite=Lax (set par Django, invisible au JS)

## Workflow quotidien

| Commande | Effet |
|---|---|
| `make help` | liste toutes les cibles, regroupées par section |
| `make api-up` / `api-down` | start / stop des conteneurs |
| `make api-migrate` / `api-test` | migrations / tests Django |
| `make api-seed` | seed du catalogue (175 jeux) |
| `make mobile-start` | dev server Expo |
| `make web-start` | dev server Vite (`http://localhost:5173`) |
| `make web-build` | build SSR production (`apps/web/build/{server,client}/`) |
| `make gen-types` | régénère `@gamestackr/api-types` depuis le backend |
| `make lint` / `make format` | Biome (TS) + ruff (Python) |

## Pièges connus

- **Device physique mobile** : `localhost` ne fonctionne pas, mettre l'IP du Mac dans `apps/mobile/.env` (`EXPO_PUBLIC_API_URL`).
- **Émulateur Android** : utiliser `http://10.0.2.2:8000`.
- **Web cookies** : `CORS_ALLOWED_ORIGINS=*` est incompatible avec credentials. Lister explicitement l'origine (déjà fait : `http://localhost:5173` en dev).
- **Après changement d'API** : `make gen-types` puis redémarrer le TS server de ton IDE.

## Plus loin

- [`apps/api/README.md`](apps/api/README.md) — backend Django
- [`apps/mobile/README.md`](apps/mobile/README.md) — mobile Expo
- [`apps/web/README.md`](apps/web/README.md) — web Vite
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
