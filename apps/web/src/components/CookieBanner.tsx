import { LEGAL_PATHS } from "@gamestackr/constants";
import { Link } from "react-router";
import { useCookieNoticeStore } from "@/consent/store";

/**
 * Bandeau cookies INFORMATIF (pas un consentement).
 *
 * Le site n'utilise que des cookies strictement nécessaires (auth httpOnly) et
 * aucun tracker → la CNIL n'impose pas de bandeau de consentement, seulement de
 * la transparence. Ce bandeau informe et se ferme une fois lu (dismiss persisté).
 * Pas de bouton « Refuser » : il n'y a rien d'optionnel à refuser.
 */
export function CookieBanner() {
  const dismissed = useCookieNoticeStore((s) => s.dismissed);
  const dismiss = useCookieNoticeStore((s) => s.dismiss);

  if (dismissed) return null;

  return (
    <section
      aria-label="Information sur les cookies"
      className="fixed inset-x-0 bottom-0 z-40 border-bg-divider border-t bg-bg-elevated/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-muted">
          On n'utilise que des cookies strictement nécessaires au fonctionnement du site (pas de
          pub, pas de suivi).{" "}
          <Link
            to={LEGAL_PATHS.cookies}
            className="text-accent-to underline-offset-2 hover:underline"
          >
            En savoir plus
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="h-9 shrink-0 rounded-pill bg-accent-to px-4 font-medium text-sm text-white transition-opacity hover:opacity-90"
        >
          Compris
        </button>
      </div>
    </section>
  );
}
