import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { BACK_TO_TOP_THRESHOLD } from "@/lib/dimensions";
import { ICON_SIZE } from "@/lib/icons";
import { reducedMotionQuery } from "@/lib/motion";

/**
 * Bouton flottant "retour en haut" — apparaît au scroll long.
 *
 * WHY : sur les pages longues (home avec 50+ rows, browse avec scroll infini,
 *   fiche jeu avec multiples sections), retourner en haut au clavier prend
 *   du temps (Home key inégalement supportée, Ctrl+Home pas évident pour
 *   l'utilisateur lambda). Bouton FAB bottom-right + scroll smooth = pattern
 *   web reconnu (Medium / Substack / Notion). Rendu globalement par
 *   `AppLayout` — présent sur toutes les routes.
 * STRUCTURE :
 *   - Listener `window.scroll` (passive) qui set `visible` au-delà du seuil
 *   - Apparition / disparition en transition CSS pure (fade + slide-up,
 *     200ms) — PAS de framer-motion : ce composant est monté sur toutes les
 *     routes via `_layout`, une dep framer ici tirerait son chunk (~40 kB gz)
 *     dans le chemin critique. Le bouton reste monté et passe par
 *     `opacity-0` + `pointer-events-none` + `aria-hidden` quand invisible.
 *   - `aria-label` "Retour en haut" pour les screen readers ; `aria-hidden`
 *     + `tabIndex=-1` quand caché → exclu de l'arbre a11y et du tab order
 *   - `behavior: "smooth"` natif (`window.scrollTo` gère mieux l'arrêt si
 *     l'utilisateur scrolle pendant l'animation)
 *   - z-40 : sous Header (z-50) mais au-dessus du content normal
 * EDGE : respecte `prefers-reduced-motion` via `motion-reduce:transition-none`
 *   — sous réglage réduit, apparition/disparition instantanée (pas de slide,
 *   pas de fade). Le smooth scroll natif respecte déjà la préférence OS.
 * DEPS : `BACK_TO_TOP_THRESHOLD` (lib/dimensions), `cn`.
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > BACK_TO_TOP_THRESHOLD);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        document.getElementById("contenu")?.focus({ preventScroll: true });
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia(reducedMotionQuery).matches ? "instant" : "smooth",
        });
      }}
      aria-label="Retour en haut"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        "fixed right-5 bottom-[calc(1.25rem+var(--notice-height,env(safe-area-inset-bottom)))] z-40 flex size-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-card transition-[opacity,translate] duration-(--duration-normal) ease-out hover:opacity-90 motion-reduce:transition-none",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <ArrowUp size={ICON_SIZE.xl} strokeWidth={2.5} />
    </button>
  );
}
