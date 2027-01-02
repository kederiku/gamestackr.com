# Changelog

## [0.15.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.14.1...api-v0.15.0) (2027-01-02)


### Features

* **web:** refondre l’identité de GameStackr et la navigation du catalogue ([#92](https://github.com/kederiku/gamestackr.com/issues/92)) ([3409e82](https://github.com/kederiku/gamestackr.com/commit/3409e82a22538c04945beb29f1b4dcfd10d9363c))


### Bug Fixes

* **api:** corriger les 36 diagnostics OpenAPI de drf-spectacular ([#90](https://github.com/kederiku/gamestackr.com/issues/90)) ([a941234](https://github.com/kederiku/gamestackr.com/commit/a941234b45b5650dd7bff4bc66c9fdac42342c81))

## [0.14.1](https://github.com/kederiku/gamestackr.com/compare/api-v0.14.0...api-v0.14.1) (2027-01-01)


### Refactor

* réorganiser le catalogue et les parcours web et mobile ([#88](https://github.com/kederiku/gamestackr.com/issues/88)) ([5d8ebc3](https://github.com/kederiku/gamestackr.com/commit/5d8ebc3fa24142f2425fdcdcc5fbcbdee4102a8d))

## [0.14.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.13.0...api-v0.14.0) (2026-06-12)


### Features

* **auth:** erreurs de champ à l'inscription + e-mail non énumérable ([#83](https://github.com/kederiku/gamestackr.com/issues/83)) ([8e603a5](https://github.com/kederiku/gamestackr.com/commit/8e603a561ded69461669dcb3b15ba3e5aedbaa32))

## [0.13.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.12.0...api-v0.13.0) (2026-06-11)


### Features

* refonte auth — reset/changement mdp, vérification par code, 2FA TOTP ([#72](https://github.com/kederiku/gamestackr.com/issues/72)) ([92240f4](https://github.com/kederiku/gamestackr.com/commit/92240f4ed00da139658da47d4798e9e460e6b43b))

## [0.12.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.11.4...api-v0.12.0) (2026-06-11)


### Features

* page contact anti-spam + signalements d'erreur (web + mobile) ([#70](https://github.com/kederiku/gamestackr.com/issues/70)) ([ef39a70](https://github.com/kederiku/gamestackr.com/commit/ef39a70d1679320eafc98988972d9579de447702))

## [0.11.4](https://github.com/kederiku/gamestackr.com/compare/api-v0.11.3...api-v0.11.4) (2026-06-10)


### Refactor

* audit architecture — 34 fixes DRY/perf/sécu (web+api) ([#67](https://github.com/kederiku/gamestackr.com/issues/67)) ([afca3b8](https://github.com/kederiku/gamestackr.com/commit/afca3b83d901f54f7c22235d81b774f5fb6b2f46))

## [0.11.3](https://github.com/kederiku/gamestackr.com/compare/api-v0.11.2...api-v0.11.3) (2026-06-10)


### Refactor

* **api:** monter les modèles de base abstraits dans core/ ([#11](https://github.com/kederiku/gamestackr.com/issues/11)) ([#65](https://github.com/kederiku/gamestackr.com/issues/65)) ([8525f9f](https://github.com/kederiku/gamestackr.com/commit/8525f9f936595d8c381858a4c8e99189a5942d46))

## [0.11.2](https://github.com/kederiku/gamestackr.com/compare/api-v0.11.1...api-v0.11.2) (2026-06-10)


### Refactor

* **api:** dénormaliser Game.is_listable (browse sans JOIN+DISTINCT) ([#11](https://github.com/kederiku/gamestackr.com/issues/11)) ([#63](https://github.com/kederiku/gamestackr.com/issues/63)) ([1e470f7](https://github.com/kederiku/gamestackr.com/commit/1e470f7c7d5c5edd3ace6f947308a5a4cd5e832e))

## [0.11.1](https://github.com/kederiku/gamestackr.com/compare/api-v0.11.0...api-v0.11.1) (2026-06-10)


### Refactor

* Vague 0 quick wins — perf API, contrats hooks, ErrorBoundary ([#50](https://github.com/kederiku/gamestackr.com/issues/50)) ([2f8f4fe](https://github.com/kederiku/gamestackr.com/commit/2f8f4feb59e139f42b6825da1fcf5aa4422ee234))

## [0.11.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.10.0...api-v0.11.0) (2026-06-09)


### Features

* favoris basés sur la vidéo + page « Ma file » repensée (2 sections) ([#47](https://github.com/kederiku/gamestackr.com/issues/47)) ([bfa6e52](https://github.com/kederiku/gamestackr.com/commit/bfa6e52310ad94c290749ae9f34ef98fa47898ac))

## [0.10.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.9.0...api-v0.10.0) (2026-06-09)


### Features

* favoris fonctionnels (jeux + playlists) + bouton Partager ([#44](https://github.com/kederiku/gamestackr.com/issues/44)) ([a638617](https://github.com/kederiku/gamestackr.com/commit/a638617392dd4a1c37411ff30270fee7fce05615))

## [0.9.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.8.0...api-v0.9.0) (2026-06-09)


### Features

* SEO Let's Play — vague 1 (trending, FAQ, métadonnées vidéo) + sitemap index paginé ([#42](https://github.com/kederiku/gamestackr.com/issues/42)) ([b2ae34e](https://github.com/kederiku/gamestackr.com/commit/b2ae34ebe7a8bbf4a3825a08cde55ba4611e2a6e))

## [0.8.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.7.1...api-v0.8.0) (2026-06-05)


### Features

* **web:** SEO & IA — migration SSR à la demande + answer-engine + déploiement o2switch ([#39](https://github.com/kederiku/gamestackr.com/issues/39)) ([f980f47](https://github.com/kederiku/gamestackr.com/commit/f980f479ed8f3eb4b34298e978de354e6fb20991))

## [0.7.1](https://github.com/kederiku/gamestackr.com/compare/api-v0.7.0...api-v0.7.1) (2026-06-03)


### Bug Fixes

* audit monorepo — bugs, dette technique, a11y & carousels Embla ([#37](https://github.com/kederiku/gamestackr.com/issues/37)) ([2039470](https://github.com/kederiku/gamestackr.com/commit/2039470122310046d56df8176229d15c0f99725a))

## [0.7.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.6.2...api-v0.7.0) (2026-06-02)


### Features

* mise en conformité RGPD (web + mobile + API) ([#35](https://github.com/kederiku/gamestackr.com/issues/35)) ([029f9b1](https://github.com/kederiku/gamestackr.com/commit/029f9b157a7c1f212454c03b501b6264ebdc8fe3))

## [0.6.2](https://github.com/kederiku/gamestackr.com/compare/api-v0.6.1...api-v0.6.2) (2026-06-02)


### Chores

* items reportés du cleanup (split hooks.ts, Maestro CI, tests taxonomies mobile, tsconfig) ([#33](https://github.com/kederiku/gamestackr.com/issues/33)) ([ddc33a1](https://github.com/kederiku/gamestackr.com/commit/ddc33a13387890b888832de168e3543eb384f239))

## [0.6.1](https://github.com/kederiku/gamestackr.com/compare/api-v0.6.0...api-v0.6.1) (2026-06-02)


### Chores

* nettoyage & optimisation best-practices (backend + web + mobile + CI) ([#31](https://github.com/kederiku/gamestackr.com/issues/31)) ([e2bd3d7](https://github.com/kederiku/gamestackr.com/commit/e2bd3d7a0265b1f16edc59bb043d0aeadd53a052))

## [0.6.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.5.0...api-v0.6.0) (2026-06-02)


### Features

* rangs creator interleavés dans la home ([#29](https://github.com/kederiku/gamestackr.com/issues/29)) ([81e0122](https://github.com/kederiku/gamestackr.com/commit/81e012230266be211d978d81e572078aae82fd4d))

## [0.5.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.4.1...api-v0.5.0) (2026-05-23)


### Features

* rich game metadata + Continue à regarder + design system unifié ([#27](https://github.com/kederiku/gamestackr.com/issues/27)) ([f01e212](https://github.com/kederiku/gamestackr.com/commit/f01e21247463970650d2da3e33ea3c5e8473d534))

## [0.4.1](https://github.com/kederiku/gamestackr.com/compare/api-v0.4.0...api-v0.4.1) (2026-05-02)


### Bug Fixes

* **api:** images bloquées sur le blurhash — URLs absolues + variantes vérifiées ([#25](https://github.com/kederiku/gamestackr.com/issues/25)) ([3a07217](https://github.com/kederiku/gamestackr.com/commit/3a07217bbb817f74220c8c4aa0fb5470b174c1ca))

## [0.4.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.3.0...api-v0.4.0) (2026-05-02)


### Features

* refactor API en /v1/ — filtres par id, throttling, cursor pagination, ETag ([#22](https://github.com/kederiku/gamestackr.com/issues/22)) ([d9eb1f0](https://github.com/kederiku/gamestackr.com/commit/d9eb1f0ad0bad27d71d5b40baa4e8462e12c5705))

## [0.3.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.2.0...api-v0.3.0) (2026-05-02)


### Features

* ajout du concept de tag sur games ([#20](https://github.com/kederiku/gamestackr.com/issues/20)) ([5205599](https://github.com/kederiku/gamestackr.com/commit/5205599bfab5eca211c13c99edbbfe8542471844))

## [0.2.0](https://github.com/kederiku/gamestackr.com/compare/api-v0.1.0...api-v0.2.0) (2026-05-02)


### Features

* optimisation images — WebP variantes + blurhash + srcset/prefetch ([#15](https://github.com/kederiku/gamestackr.com/issues/15)) ([32e2765](https://github.com/kederiku/gamestackr.com/commit/32e2765543efce75e4c86506f9d550de30020158))
