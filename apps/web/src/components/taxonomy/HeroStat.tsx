/**
 * Mini stat du hero des pages d'index riches (/studios, /franchises) —
 * chiffre `font-display` big au-dessus d'un label mono uppercase dim.
 *
 * WHY : pattern cohérent avec StudioStatBanner mais sans wrapper card (les
 *   stats du hero vivent dans l'air, alignées à droite). Pas de gradient ici —
 *   la signature gradient est réservée aux lettres A-Z (séparateurs de la
 *   liste). Garder un seul endroit où le gradient apparaît rend la signature
 *   plus forte. Était dupliqué au caractère près entre `StudiosIndexPage` et
 *   `FranchisesIndexPage` — extrait ici (audit B3).
 * DEPS : aucune — pur composant de présentation (`<dd>`/`<dt>`, à rendre
 *   dans un `<dl>` parent).
 */

interface HeroStatProps {
  value: number;
  label: string;
}

export function HeroStat({ value, label }: HeroStatProps) {
  return (
    <div className="flex flex-col gap-1">
      <dd className="h-display-lg text-text tabular-nums">{value}</dd>
      <dt className="font-medium font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
        {label}
      </dt>
    </div>
  );
}
