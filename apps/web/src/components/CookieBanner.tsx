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
      className="fixed inset-x-0 bottom-0 z-40 border-bg-divider border-t bg-bg-elevated"
    >
      <div className="mx-auto flex max-w-3xl items-center justify-center gap-4 px-4 py-2.5 sm:gap-6">
        <p className="text-text-muted text-xs sm:text-sm">
          Seulement des cookies nécessaires au site, sans publicité ni suivi.{" "}
          <Link
            to={LEGAL_PATHS.cookies}
            className="text-accent underline underline-offset-2 hover:text-text"
          >
            En savoir plus
          </Link>
          .
        </p>
        <button type="button" onClick={dismiss} className="action-secondary min-h-10 px-4">
          Compris
        </button>
      </div>
    </section>
  );
}
