import { CONTACT_URL } from "@gamestackr/constants";
import { ContactForm } from "@/feedback/ContactForm";
import { pageMeta } from "@/lib/routeMeta";

/**
 * Head SSR : page publique INDEXABLE (canonical /contact). Pas de loader —
 * aucune donnée serveur (le token de formulaire est fetché côté client, un
 * token frais par montage).
 */
export function meta() {
  return pageMeta({
    title: "Contact",
    description:
      "Une question, une suggestion ou un souci sur Gamestackr ? Écris-nous, on lit tout.",
    canonical: CONTACT_URL,
  });
}

/**
 * Page contact — route mince : heading + intro, le formulaire vit dans
 * `ContactForm` (src/feedback/). Cache public hérité du layout `_layout`.
 */
export default function ContactRoute() {
  return (
    <div className="page-shell grid max-w-6xl gap-8 py-8 sm:py-14 lg:grid-cols-[2fr_3fr] lg:gap-16">
      <header>
        <h1 className="h-display-xl">Contact</h1>
        <p className="mt-4 max-w-lg text-pretty text-text-muted leading-relaxed">
          Une question, une suggestion, une erreur dans le catalogue ou un problème avec le site ?
          Envoie-nous un message — on te répond dès que possible.
        </p>
      </header>
      <ContactForm />
    </div>
  );
}
