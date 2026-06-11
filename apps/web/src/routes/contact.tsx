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
    <main className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="font-display font-semibold text-3xl text-text -tracking-[0.02em]">Contact</h1>
      <p className="mt-3 text-sm text-text-muted leading-relaxed">
        Une question, une suggestion, une erreur dans le catalogue ou un problème avec le site ?
        Envoie-nous un message — on te répond dès que possible.
      </p>
      <div className="mt-8">
        <ContactForm />
      </div>
    </main>
  );
}
