/**
 * Fond décoratif des pages auth — deux halos lumineux gradient signature
 * (accent-from → accent-to) positionnés en haut à gauche et en bas à droite.
 *
 * WHY : donne une identité visuelle aux pages auth hors AppLayout, en
 *   prolongeant le langage brand (même gradient que le logo, les CTAs) sans
 *   recourir à des images ou des ressources externes. L'effet reste subtil
 *   (opacity basse, blur fort) pour un rendu premium et non distrayant.
 * TECHNIQUE : radial-gradient CSS pur, position absolute, pointer-events-none,
 *   aria-hidden. SSR-safe (pas de JS). Pas de layout shift.
 * A11Y : aria-hidden + pointer-events-none — invisible et non-interactif pour
 *   les AT et les clics.
 */
export function AuthBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      {/* Halos ANCRÉS AU CENTRE de l'écran (pas aux coins) : ils restent
          accrochés à la carte quel que soit le viewport — sur grand écran,
          des halos en coins seraient déconnectés du formulaire. Ils débordent
          volontairement SOUS la carte : c'est ce que son backdrop-blur floute,
          ce qui rend l'effet verre réellement perceptible. */}
      {/* Halo haut-gauche de la carte — bleu dominant (accent-from) */}
      <div
        className="-translate-x-[88%] -translate-y-[85%] absolute top-1/2 left-1/2 size-[640px] rounded-full opacity-[0.16]"
        style={{
          background:
            "radial-gradient(circle at center, var(--color-accent-from) 0%, transparent 70%)",
          filter: "blur(48px)",
        }}
      />
      {/* Halo bas-droite de la carte — violet dominant (accent-to) */}
      <div
        className="-translate-x-[12%] -translate-y-[15%] absolute top-1/2 left-1/2 size-[560px] rounded-full opacity-[0.14]"
        style={{
          background:
            "radial-gradient(circle at center, var(--color-accent-to) 0%, transparent 70%)",
          filter: "blur(48px)",
        }}
      />
    </div>
  );
}
