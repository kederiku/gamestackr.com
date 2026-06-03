/**
 * Store Zustand du bandeau cookies — état de fermeture persistant.
 *
 * WHY : le site n'utilise QUE des cookies strictement nécessaires (auth
 *   httpOnly) — aucun tracker. La CNIL n'exige donc PAS de consentement, juste
 *   de la transparence. Ce bandeau est purement INFORMATIF : `dismissed` mémorise
 *   que l'utilisateur l'a lu, ce n'est PAS un enregistrement de consentement.
 * STRUCTURE :
 *   - `dismissed: boolean` — le bandeau a été fermé.
 *   - `dismiss()` — ferme le bandeau (persisté en localStorage).
 * CAPS : persisté sous `gamestackr.cookie-notice` → reste fermé entre sessions.
 * DEPS : `zustand` + middleware `persist`.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storageKeys";

interface CookieNoticeState {
  dismissed: boolean;
  dismiss: () => void;
}

export const useCookieNoticeStore = create<CookieNoticeState>()(
  persist(
    (set) => ({
      dismissed: false,
      dismiss: () => set({ dismissed: true }),
    }),
    { name: STORAGE_KEYS.cookieNotice },
  ),
);
