import type { FaqItem } from "@/lib/gameFaq";

/**
 * Bloc FAQ visible d'une fiche créateur — DOIT refléter le FAQPage JSON-LD émis
 * par le `meta` de la route (cohérence Google + signal de citation IA). Même
 * structure sémantique que `GameFAQ` (`<dl>/<dt>/<dd>` + H2). `null` si aucune
 * stat exploitable (pas de FAQ vide). Cf. `buildCreatorFAQ`.
 */
export function CreatorFAQ({ items }: { items: FaqItem[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="creator-faq-title" className="mt-12 scroll-mt-[120px]">
      <h2
        id="creator-faq-title"
        className="mb-4 font-display font-semibold text-[22px] text-text -tracking-[0.02em] sm:text-[24px]"
      >
        Questions fréquentes
      </h2>
      <dl className="space-y-4">
        {items.map((it) => (
          <div
            key={it.question}
            className="rounded-xl border border-bg-divider/40 bg-bg-elevated/40 p-4"
          >
            <dt className="font-medium text-[15px] text-text sm:text-base">{it.question}</dt>
            <dd className="mt-1.5 text-[14px] text-text-muted leading-relaxed sm:text-[15px]">
              {it.answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
