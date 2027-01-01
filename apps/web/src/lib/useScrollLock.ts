import { useEffect } from "react";

let activeLocks = 0;
let savedOverflow = "";

/** Pendant la fermeture d'une surface, une autre peut déjà avoir pris le relais. */
export function useScrollLock(active = true): void {
  useEffect(() => {
    if (!active) return;
    if (activeLocks === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    activeLocks++;
    return () => {
      activeLocks--;
      if (activeLocks === 0) document.body.style.overflow = savedOverflow;
    };
  }, [active]);
}
