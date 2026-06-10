---
name: add-design-token
description: Ajoute, modifie ou consolide un design token (couleur, typo, spacing, shadow, radius, easing) côté web (Tailwind 4 `@theme` dans globals.css) et mobile (NativeWind), met à jour DESIGN_TOKENS.md, et refactore les usages hardcodés correspondants. À utiliser quand l'utilisateur dit "ajoute un token", "j'ai besoin d'une nouvelle couleur", "change la valeur de X", "remplace ce hex hardcodé par un token", "harmonise le design system".
---

# Ajouter / modifier un design token

`apps/web` utilise Tailwind 4 avec un `@theme` block qui expose chaque variable `--*` comme utility class automatiquement. Côté mobile, `tailwind.config.js` (NativeWind) doit être tenu en miroir quand pertinent.

**Règle d'or** : aucun hexa dans un composant. Si tu en vois un, soit il manque un token, soit le composant doit utiliser un token existant.

## 1. Cadrer

- **Justifier** : pourquoi un token existant ne suffit pas ? Lister les tokens déjà présents qui pourraient répondre au besoin (lire `apps/web/DESIGN_TOKENS.md` en entier).
- **Catégorie** : couleur (surface, accent, status, text), typo (police, taille, weight), spacing, shadow, radius, easing.
- **Naming** : suivre la convention observée (`bg-*` pour surfaces, `text-*` pour texte, `accent-*` pour brand, `radius-*` pour radius). Pas de nom métier (`game-card-bg` non — `bg-bg-card` oui).
- **Web seul ou web + mobile ?** : un token de couleur de brand doit exister des deux côtés. Un token spécifique à une UI web (ex. `bg-glass` pour header sticky) peut rester web-only.
- **Contraste** (si couleur de texte) : calculer le ratio sur `bg-bg` (`#0a0a0a`). WCAG AA = 4.5:1 normal text, 3:1 large text. Si < 4.5:1, **marquer comme décoratif** (`aria-hidden="true"` obligatoire à l'usage).

## 2. Ajouter le token côté web

### a. Source de vérité : `apps/web/src/styles/globals.css`

Le fichier contient un `@theme { ... }` block. Ajouter ta variable dans la section thématique correspondante :

```css
@theme {
  /* Couleurs : surfaces */
  --color-bg: #0a0a0a;
  --color-bg-elevated: #141416;
  --color-bg-card: #1a1a1d;
  --color-bg-mon-nouveau-token: #20202a;   /* ← ajout */

  /* ... */
}
```

Tailwind 4 expose **automatiquement** `--color-bg-mon-nouveau-token` comme `bg-bg-mon-nouveau-token` (utility). Pas besoin de toucher `tailwind.config.*`.

Conventions de préfixe pour que l'utility soit générée correctement :
- `--color-*` → `bg-*`, `text-*`, `border-*`, `ring-*`, `from-*`, `to-*` (toutes les utilities couleur).
- `--radius-*` → `rounded-*`.
- `--shadow-*` → `shadow-*`.
- `--font-*` → `font-*`.
- `--text-*` → `text-*` (taille).
- `--ease-*` → `ease-*`.

### b. Variable mode-aware ?

Le repo est **100% dark mode** (`<html data-theme="dark">`). Pas de switch light pour l'instant — ne pas ajouter de `@media (prefers-color-scheme: light)` sauf si l'utilisateur lance officiellement un mode light.

## 3. Documenter dans `DESIGN_TOKENS.md`

Ouvrir `apps/web/DESIGN_TOKENS.md` et **ajouter une ligne dans le tableau de la section correspondante** :

```markdown
### Surfaces (backgrounds)

| Token | Valeur | Usage |
|---|---|---|
| `bg-bg` | `#0a0a0a` | Fond global de l'app |
| `bg-bg-mon-nouveau-token` | `#20202a` | <Usage précis : "Fond des cards en état sélectionné", "Surface promotionnelle limitée"> |
```

Pour un token de **texte**, inclure la colonne `Ratio sur bg` + `WCAG` :

```markdown
| `text-text-new` | `#bbbbbb` | ~6:1 | <Usage> | AA |
```

Si le token est sous le seuil AA → ajouter une ligne en gras "⚠️ DÉCORATIF UNIQUEMENT (aria-hidden)".

## 4. Mobile (si applicable)

Le theming mobile passe par un pipeline à 3 étages — **jamais de hex en dur** dans `tailwind.config.js` (ça court-circuiterait le light mode mobile) :

1. **Valeurs** : ajouter la couleur à `LIGHT_COLORS` **et** `DARK_COLORS` dans `apps/mobile/src/lib/theme.ts` (le type `Palette` est un mapped type dérivé des clés de `DARK_COLORS` — il se met à jour automatiquement).
2. **Variables CSS** : la fonction `paletteToVars()` de `apps/mobile/src/components/ThemeBoundary.tsx` mappe chaque clé vers une variable `--color-*` — vérifier que le mapping couvre la nouvelle clé.
3. **Utility NativeWind** : ajouter l'entrée dans `apps/mobile/tailwind.config.js` au format `rgb(var(--color-*) / <alpha-value>)` :

```js
// apps/mobile/tailwind.config.js (extrait)
colors: {
  bg: {
    "mon-nouveau-token": "rgb(var(--color-bg-mon-nouveau-token) / <alpha-value>)",
  },
},
```

Ne pas mirorer **systématiquement** : un token spécifique web (header glass, easing UI) n'a pas vocation à exister côté mobile.

## 5. Refactor les hardcodés existants

Si tu ajoutes un token qui correspond à une valeur déjà répétée hardcodée dans le code, **refactorer en même temps** :

```bash
# Trouver les usages hardcodés du hex
rg -n "#20202a" apps/web/src/ apps/mobile/src/ apps/mobile/app/
rg -n "rgb\(32,\s*32,\s*42\)" apps/web/src/
```

Remplacer chaque occurrence par la classe utility (`bg-bg-mon-nouveau-token`).

## 6. Validation

```bash
make web-typecheck                       # certaines erreurs de classes invalides apparaissent ici
make web-test                            # snapshot ou class assertions cassées si refacto
make web-start                           # smoke test visuel : vérifier que le nouveau token s'applique
```

Côté visuel : ouvrir la page utilisant le token, vérifier la couleur rendue (DevTools → Computed → confirmer que `background-color: rgb(32, 32, 42)` apparaît bien). Si NULL, le token n'est pas chargé — vérifier le naming et le @theme block.

## 7. Modifier un token existant (rebrand, ajustement)

**Cas plus risqué que l'ajout** : un token modifié impacte tous les usages.

1. Lister les usages : `rg -n "bg-bg-card" apps/web/src/` pour avoir l'inventaire.
2. Modifier la valeur dans `globals.css` (et côté mobile dans `apps/mobile/src/lib/theme.ts` — valeurs light + dark — si le token y est miroité).
3. Mettre à jour la valeur dans `DESIGN_TOKENS.md`.
4. **Smoke test visuel sur toutes les pages** (au moins les principales : home, browse, game detail, login).
5. Si breaking visuel non désiré : revert et créer un **nouveau** token à la place plutôt que muter l'existant.

## 8. Supprimer un token

Encore plus risqué. Ne le faire que si **0 usage**.

```bash
rg -n "bg-mon-token-obsolete" apps/web/ apps/mobile/
# Si vide → safe à supprimer de globals.css + DESIGN_TOKENS.md.
# Si pas vide → refactor les usages d'abord, OU garder le token.
```

## Pièges

- **Token nommé sans préfixe Tailwind** (`--ma-couleur: #fff;`) → ne sera pas exposé comme utility. Suivre les préfixes (`--color-`, `--radius-`, etc.).
- **Token avec espace ou casse mixte** dans le nom → erreurs CSS. Utiliser kebab-case strict.
- **Oubli de DESIGN_TOKENS.md** → token "fantôme" que personne ne sait utiliser sauf en lisant globals.css. **Documenter à chaque ajout.**
- **Refactor partiel** : remplacer 5 occurrences sur 8 d'un hex. Faire `rg` global avant de signaler "fini".
- **Token brand-fort sans usage** : ne pas ajouter pour "au cas où" — ajouter quand un composant en a besoin.
- **Modifier `bg-bg`** : extrême prudence, c'est le fond global. Probable cascade visuelle inattendue partout.

## Sources à connaître

- `apps/web/src/styles/globals.css` — source de vérité Tailwind v4 (@theme block).
- `apps/web/DESIGN_TOKENS.md` — doc lisible (tableaux par catégorie : couleurs, typo, échelle icônes, spacing, shadows, radius, easings, utilities composées, a11y).
- `apps/mobile/src/lib/theme.ts` (`LIGHT_COLORS`/`DARK_COLORS`) + `apps/mobile/src/components/ThemeBoundary.tsx` (`paletteToVars`) + `apps/mobile/tailwind.config.js` — pipeline mobile.
- Utilities composées typographiques (`.eyebrow`, `.h-display-*`, `.text-meta`) dans la section 2 (Typographie) de `DESIGN_TOKENS.md` ; `.card-interactive` et consorts dans la section 8 — préférer ces shorthand aux compositions ad-hoc.

## Enchaînement typique

1. Agent `designer` propose / valide le besoin.
2. `add-design-token` (cette skill) — ajout dans globals.css + doc.
3. Refactor des hardcodés.
4. Smoke test visuel.
5. Skill `pr-prep` pour la PR.
