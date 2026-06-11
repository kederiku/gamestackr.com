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
      {/* Halo haut-gauche — bleu dominant (accent-from) */}
      <div
        className="absolute -top-32 -left-32 size-[600px] rounded-full opacity-[0.12]"
        style={{
          background:
            "radial-gradient(circle at center, var(--color-accent-from) 0%, transparent 70%)",
          filter: "blur(48px)",
        }}
      />
      {/* Halo bas-droite — violet dominant (accent-to) */}
      <div
        className="absolute -right-32 -bottom-32 size-[500px] rounded-full opacity-[0.10]"
        style={{
          background:
            "radial-gradient(circle at center, var(--color-accent-to) 0%, transparent 70%)",
          filter: "blur(48px)",
        }}
      />
    </div>
  );
}
