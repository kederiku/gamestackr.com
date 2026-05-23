import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { BACK_TO_TOP_THRESHOLD } from "@/lib/dimensions";
import { ICON_SIZE } from "@/lib/icons";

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
 *   - `AnimatePresence` apparition / disparition (slide-up + fade, 180ms)
 *   - `aria-label` "Retour en haut" pour les screen readers
 *   - `behavior: "smooth"` natif (pas de framer-motion ici — `window.scrollTo`
 *     gère mieux l'arrêt si l'utilisateur scrolle pendant l'animation)
 *   - z-40 : sous Header (z-50) mais au-dessus du content normal
 * EDGE : pas de respect de `prefers-reduced-motion` (l'apparition est légère
 *   ~180ms, et le smooth scroll natif respecte déjà la préférence OS).
 * DEPS : `BACK_TO_TOP_THRESHOLD` (lib/dimensions), framer-motion.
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
    <AnimatePresence>
      {visible ? (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.18 }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Retour en haut"
          className="fixed right-5 bottom-5 z-40 flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-accent-from to-accent-to text-white shadow-lg shadow-black/40 transition-opacity hover:opacity-90"
        >
          <ArrowUp size={ICON_SIZE.xl} strokeWidth={2.5} />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
