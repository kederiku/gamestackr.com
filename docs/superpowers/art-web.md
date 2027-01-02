# Illustrations de remplacement pour GameStackr

Ces illustrations originales servent aux fiches sans visuel. Elles représentent des univers imaginaires et ne constituent pas les jaquettes officielles des jeux.

L’outil Imagegen intégré à Codex a généré sept PNG opaques avec les consignes ci-dessous. Les sources restent hors dépôt. Les 29 JPEG de `apps/web/public/art/` sont encodés avec MozJPEG via Sharp, en qualité 79 pour les panoramas et 80 pour les couvertures.

Les cinq panoramas au format 2,4:1 concentrent l’action dans le tiers droit. Pour les 24 couvertures, deux planches de 1 182 × 1 330 px ont été découpées avec pngjs, de gauche à droite puis de haut en bas. Chaque rectangle mesure 284 × 426 px. Les coordonnées en pixels sont mesurées depuis le coin supérieur gauche. En cas de nouvelle génération, vérifier les limites entre les cases avant la découpe.

| Couvertures | Abscisses des colonnes | Ordonnées des rangées |
| --- | --- | --- |
| 0 à 11 | 9, 305, 594, 889 | 8, 451, 895 |
| 12 à 23 | 6, 301, 597, 893 | 8, 451, 895 |

## Variantes pour le navigateur

Les JPEG restent les sources des 83 variantes WebP. Pour les régénérer, placer Sharp 0.34.5 dans un environnement de travail temporaire, puis exécuter ce script avec le chemin absolu de `apps/web/public/art` en argument. L’application n’a pas besoin de Sharp à l’exécution.

```js
// generate-art.mjs
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const dir = process.argv[2];
for (const name of await readdir(dir)) {
  if (!name.endsWith(".jpg")) continue;
  const widths = name.startsWith("cover-") ? [96, 168, 284] : [720, 1280];
  if (name === "vista.jpg") widths.push(320);
  for (const width of widths) {
    await sharp(join(dir, name))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(join(dir, name.replace(".jpg", `-${width}.webp`)));
  }
}
```

Les 24 couvertures de 96 px pèsent ensemble 117 570 octets. La recherche et les petites listes peuvent les utiliser à la place du lot de 168 px de 305 208 octets. Le fond de secours du lecteur utilise `vista-320.webp`. Après tout remplacement, vérifier les cadres, les attributs de taille et les fichiers référencés avec [les tests des illustrations](../../apps/web/src/tests/components/PlaceholderImage.test.tsx).

## `vista.jpg`

```text
Use case: stylized-concept
Asset type: extra-wide panoramic adventure game key art, 2.4:1 horizontal, full bleed.
Primary request: A breathtaking sense of discovery, a small original adventurer seen from behind on a windswept grassy outcrop on the RIGHT third, warm vermilion windblown scarf extending to the right, dark hoodless coat and small travel pack. Far away, the monumental ruined spire of a celestial observatory with a shattered golden ring peeks through the clouds across a lush winding river valley, receding ridges of petrol blue mountains. Turquoise sky billowing with huge cream cumulus lit by gold afternoon sun. Patches of golden windblown grass and tiny wildflowers catch the light.
Style: very polished hand-painted indie game illustration, dramatic graphic edge silhouettes and fine engraved mark making, cel painted shapes with rich gouache texture. Luminous pools of light, high contrast, sublime scale, layers of atmosphere. Evocative, memorable and joyful.
Composition: strong diagonal reveal of the landscape, viewed past the deep dark teal cliffside and shadowy framing branches that fill the entire calm LEFT third with soft low contrast shapes. All the action and brilliant sky on right. Character center at x=75%, feet y=68%, height 23% of frame against a bright sunlit backdrop, ruined tower x=57%. Designed for a VERY wide center crop. No lettering, no typography, logos, border, vignette, overlays or recognizable franchise elements.
```

## `cover-0.jpg` à `cover-11.jpg`

```text
Use case: stylized-concept
Asset type: perfectly aligned rectangular contact sheet, overall 8:9 portrait ratio, high resolution. Exactly 4 columns by 3 rows, 12 separate equal-sized PORTRAIT 2:3 artworks, zero gutters, zero borders, directly touching edge-to-edge. Each cell is a finished original illustrated indie game cover without any lettering. Nothing crosses between cells. Cuts at exactly 25%, 50%, 75% width and 33.33%, 66.67% height.
Art direction: beautiful high-end painterly game posters, expressive graphic shapes, strong value contrast, textured cel-painted brushwork, striking central iconic silhouettes, rich saturated limited palette different per image. Visual variety of scale and framing, each reads instantly when tiny.
Top row from left to right: 1) Underwater in a turquoise ocean with a giant manta ray above a tiny diver and shafts of sun. 2) Red planet filling the sky over a lonely white-suited astronaut in a crimson rocky canyon. 3) Monumental radiant golden yellow circular portal over ancient cracked black steps, one dark figure. 4) Dramatically foreshortened silver space interceptor banking through deep blue stars, fiery orange exhaust.
Middle row from left to right: 5) close up of black panther with golden eyes stalking through dense green jungle leaves. 6) Spooky gothic castle silhouetted in mist against lavender full moon. 7) A lone biker in a magenta and cyan neon city street seen from behind in rain. 8) Ochre windswept desert dunes and dark silhouettes of a caravan at peach sunset.
Bottom row from left to right: 9) A green island floating over bright blue sky and cotton clouds, red hot air balloon. 10) Icy snowy white mountain looming above a mountaineer in an orange parka, midnight blue shadows. 11) Black winged dragon in front of erupting red volcano, sparks. 12) A majestic glowing white stag with tall branching antlers in dark emerald enchanted forest.
Constraints: Absolutely NO words, symbols, letters, logos, UI or margins. No frames. Separate rectangular images, no blending. All subjects original.
```

## `frost.jpg`

```text
Use case: stylized-concept
Asset type: extra-wide panoramic fantasy game key art, 2.4:1 horizontal, full bleed.
Primary request: Enchanted polar night. A huge luminous white arctic fox spirit with long sweeping tails made of aurora-light stands on the RIGHT third of a snowy ridge, in side profile, looking left down towards a tiny bundled explorer holding a small amber lamp. A valley of jagged ice spires, snowy firs and distant mountains under mint green swirling curtains of northern lights and a field of stars. Fine sparkling ice motes, cobalt-blue shadows, violet twilight, otherworldly scale.
Style: very polished hand-painted indie game illustration, dramatic graphic edge silhouettes and fine engraved mark making, cel painted shapes with rich gouache texture. Luminous pools of light, high contrast, layers of atmosphere. Evocative and majestic.
Composition: all the action and brightest light on right. Deep dark navy, low-contrast framing trees across entire LEFT third for calm negative space. Center of fox x=75%, y=48%, all feet within middle 60% of image height, traveler x=53%, ideal for a very wide center crop. No lettering, typography, logos, border, overlays or recognizable franchise elements.
```

## `orbit.jpg`

```text
Use case: stylized-concept
Asset type: extra-wide panoramic science fiction game key art, 2.4:1 horizontal, full bleed.
Primary request: Skimming the rings of a giant gold and apricot gas planet. A single bold, striking retrofuturist spacecraft, ivory enamel hull with scarlet wing tips, cyan engine light trails, mid-flight banking towards the left, dynamic perspective on RIGHT third, warm highlights on paneling, hand-painted mechanical details. Brilliant late afternoon rim light on sweeping planet rings, distant copper nebulae and violet shadows. Flecks of ice and nearby asteroids lend a sense of motion.
Style: very polished hand-painted indie game illustration, dramatic graphic edge silhouettes and fine engraved mark making, cel painted shapes with rich gouache texture. Luminous pools of light, high contrast, sublime scale, layers of atmosphere. Evocative and kinetic.
Composition: all the action and bright colors on right. Calm dark midnight indigo starfield in entire LEFT third. Spacecraft center x=73%, y=48%, occupying 33% of image width, huge looming planet behind it. Designed for a very wide center crop. No lettering, typography, logos, border, overlays or recognizable franchise elements.
```

## `maple.jpg`

```text
Use case: stylized-concept
Asset type: extra-wide panoramic adventure game key art, 2.4:1 horizontal, full bleed.
Primary request: A windswept island of the Japanese archipelago in autumn. An original lone itinerant explorer in a black rain cape and conical straw hat is seen from behind on the RIGHT third standing among vermilion red maple leaves on a bluff, watching a pearl blue ocean, a sacred stone arch on a tiny island across the strait, layers of steep sea cliffs covered with maple forests, a distant pagoda rising above golden mist. A few brilliantly sunlit scarlet leaves scatter in the wind. Early sun piercing pale mist, yellow and peach sky. Sweeping branches of one magnificent vermilion Japanese maple frame the upper RIGHT corner. Quiet and epic, intimate sense of adventure.
Style: very polished hand-painted indie game illustration, dramatic graphic edge silhouettes and fine engraved mark making, cel painted shapes with rich gouache texture. Luminous pools of light, high contrast, sublime scale, layers of atmosphere. Evocative and majestic.
Composition: strong diagonal reveal of the landscape, viewed past the deep dark ink navy cliffside and shadowy framing branches that fill the entire calm LEFT third with soft low contrast shapes. All the action and brilliant sky on right. Character center at x=75%, feet y=68%, height 25% of frame against a bright sunlit backdrop, distant torii x=57%. Designed for a VERY wide center crop. No lettering, no typography, logos, border, vignette, overlays or recognizable franchise elements.
```

## `cover-12.jpg` à `cover-23.jpg`

```text
Use case: stylized-concept
Asset type: perfectly aligned rectangular contact sheet, overall 8:9 portrait ratio, high resolution. Exactly 4 columns by 3 rows, 12 separate equal-sized PORTRAIT 2:3 artworks, zero gutters, zero borders, directly touching edge-to-edge. Each cell is a finished original illustrated indie game cover without any lettering. Nothing crosses between cells. Cuts at exactly 25%, 50%, 75% width and 33.33%, 66.67% height.
Art direction: beautiful high-end painterly game posters, expressive graphic shapes, strong value contrast, textured cel-painted brushwork, striking central iconic silhouettes, rich saturated limited palette different per image. Visual variety of scale and framing, each reads instantly when tiny.
Top row from left to right: 1) A close-up of a determined original ronin in profile, dark conical straw hat against a red sun and cream sky, crimson maple leaves. 2) Three-masted pirate ship with black sails charging into enormous teal waves, golden sky. 3) Bright tangerine retro rally sports car skidding around a mountain bend, low front angle, blue sky and dust. 4) A tiny explorer holding a lantern in a midnight blue grotto of huge glowing pink mushrooms.
Middle row from left to right: 5) Massive weathered jade stone golem with a single luminous eye, overgrown with moss in a sunlit rainforest. 6) Close-up portrait of a fearless young adult female pilot in a leather helmet with goggles on her forehead, floating ginger curls, teal scarf, against pale yellow clouds. 7) A sinister black industrial robot with one glowing red eye emerging from scarlet steam in a factory, amber sparks. 8) Cheerful cottage on green hillside with a white-sailed windmill, sunflowers in foreground and fluffy clouds.
Bottom row from left to right: 9) An anthropomorphic red panda adventurer in a green cape carrying a big backpack, in autumn woodland, warm gold light. 10) Enormous white barn owl in flight against a violet starry sky and crescent moon. 11) A ghostly emerald skull hovering over a weathered treasure chest in a dark crypt, mystical green light. 12) A lonely red lighthouse on a rocky coast at pink dawn, seagulls and cool blue crashing surf.
Constraints: Absolutely NO words, symbols, letters, logos, UI or margins. No frames. Separate rectangular images, no blending. All subjects original.
```

## `station.jpg`

```text
Use case: stylized-concept
Asset type: extra-wide panoramic science fiction horror game key art, 2.4:1 horizontal, full bleed.
Primary request: An ominous industrial space station lost in red fog. Seen from the exterior on a narrow suspended metal catwalk, a tiny solitary astronaut in a bulky pale suit with a cold white torch on the RIGHT third faces the colossal circular docking bay of an orbital mining station. Giant broken machinery half-lost in roiling crimson steam, vertical shafts of blood red emergency lights cut through billowing dark smoke, a few sparks, steel cables droop overhead. Glimpses of stars and a distant moon through gaps. A sense of isolation, eerie mystery and immense threatening scale.
Style: very polished hand-painted indie game illustration, dramatic graphic edge silhouettes and fine engraved mark making, cel painted shapes with rich gouache texture. Luminous pools of light, high contrast, layers of atmosphere. Deep black silhouettes, a few white highlights, glowing vermilion atmosphere. Intricate retro industrial sci-fi details.
Composition: all the action and bright colors on right. Calm dark charcoal black shadowy shapes in entire LEFT third. Astronaut center x=75%, y=54%, height 24% of frame, huge circular airlock x=59%, y=43%, an immense wall of industrial machinery behind. Designed for a very wide center crop. No lettering, typography, logos, border, overlays or recognizable franchise elements.
```

## Aperçu de partage

Le fichier `apps/web/public/og-default.png` de 1 200 × 630 px est un rendu de `og-default.svg`. Il reprend le pictogramme de `favicon.svg`, le nom du site et la scène `art/vista.jpg` décrite plus haut. Pour reproduire le PNG avec Sharp, incorporer le JPEG en URI de données au rendu du SVG, conserver le cadrage à droite et exporter en PNG avec palette, qualité 96. La police de repli du rendu local est DIN Condensed.
