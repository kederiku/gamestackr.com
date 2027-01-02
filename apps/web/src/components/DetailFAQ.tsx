import type { FaqItem } from "@/lib/gameFaq";

/** Les fiches jeu et créateur affichent les mêmes réponses que leur FAQPage JSON-LD. */
export function DetailFAQ({ items, id }: { items: FaqItem[]; id: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id} className="mt-12 wrap-anywhere">
      <h2 id={id} className="h-display-lg mb-4">
        Questions fréquentes
      </h2>
      <dl className="divide-y divide-bg-divider border-y border-bg-divider">
        {items.map(({ question, answer }) => (
          <div key={question} className="py-4">
            <dt className="font-semibold">{question}</dt>
            <dd className="mt-1.5 max-w-prose text-sm text-text-muted leading-relaxed sm:text-base">
              {answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
