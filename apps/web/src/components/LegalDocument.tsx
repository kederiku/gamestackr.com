import type { LegalDoc } from "@gamestackr/api-client";
import { ChevronDown, List } from "lucide-react";
import { type ComponentProps, useId, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link } from "react-router";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/cn";

const DATE_FMT = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Mapping des éléments Markdown → tokens du design system (prose-like). */
const MARKDOWN_COMPONENTS: ComponentProps<typeof ReactMarkdown>["components"] = {
  p: ({ children }) => <p className="mt-3 text-text-muted leading-7">{children}</p>,
  ul: ({ children }) => (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-text-muted leading-7">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-text-muted leading-7">{children}</ol>
  ),
  li: ({ children }) => <li className="marker:text-text-faint">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-text">{children}</strong>,
  h3: ({ children }) => <h3 className="mt-7 font-semibold text-lg text-text">{children}</h3>,
  table: ({ children }) => (
    <div className="mt-5 max-w-full overflow-x-auto">
      <table className="w-full border-collapse max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5 max-sm:[&_td_code]:whitespace-nowrap max-sm:[&_td_code]:text-xs max-sm:[&_td_code]:hyphens-none max-sm:[&_td]:hyphens-auto max-sm:[&_td:nth-child(2)]:w-[23%] [&_td]:align-top [&_th]:whitespace-nowrap text-left text-sm text-text-muted [&_td]:p-3 [&_th]:bg-bg-chip [&_th]:p-3 [&_th]:text-text [&_tr]:border-bg-divider [&_tr]:border-b">
        {children}
      </table>
    </div>
  ),
  pre: ({ children }) => (
    <pre className="my-4 overflow-x-auto rounded-button bg-bg-card p-4 text-sm">{children}</pre>
  ),
  a: ({ href, children }) => {
    // Liens internes → react-router (SPA), externes → nouvel onglet sécurisé.
    if (href?.startsWith("/")) {
      return (
        <Link to={href} className="text-accent underline underline-offset-4 hover:text-text">
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent underline underline-offset-4 hover:text-text"
      >
        {children}
      </a>
    );
  },
};

interface LegalDocumentProps {
  doc: LegalDoc;
  className?: string;
}

/**
 * Rendu d'un document légal : titre, date de mise à jour, sommaire ancré, puis
 * les sections (heading `<h2 id>` + corps Markdown). Le contenu (type `LegalDoc`)
 * provient de l'API (`useLegalDocument`, éditable en admin). Pure présentation.
 */
export function LegalDocument({ doc, className }: LegalDocumentProps) {
  const [expanded, setExpanded] = useState(false);
  const tocId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <article
      className={cn("page-shell max-w-6xl py-8 [overflow-wrap:anywhere] sm:py-14", className)}
    >
      <h1 className="h-display-xl max-w-4xl">{doc.title}</h1>
      <p className="mt-4 text-sm text-text-dim">
        {/* updatedAt est une date seule "YYYY-MM-DD" (cf. serializer back).
            new Date("YYYY-MM-DD") la parse en UTC et décale le jour affiché
            dans les fuseaux négatifs → on force minuit LOCAL en suffixant. */}
        Dernière mise à jour le{" "}
        <time dateTime={doc.updatedAt.slice(0, 10)}>
          {DATE_FMT.format(new Date(`${doc.updatedAt.slice(0, 10)}T00:00:00`))}
        </time>
      </p>

      <div className="mt-5 grid gap-6 border-bg-divider border-t lg:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-16 lg:pt-12">
        <nav
          aria-label="Sommaire"
          className="min-w-0 self-start lg:sticky lg:top-28 lg:max-h-[calc(100svh-8rem)] lg:overflow-y-auto"
        >
          <h2 className="mb-3 hidden font-semibold text-lg lg:block">Sommaire</h2>
          <button
            type="button"
            className="flex min-h-14 w-full items-center gap-3 border-bg-divider border-b text-left font-semibold hover:text-accent lg:hidden"
            ref={toggle}
            aria-controls={tocId}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <List size={18} className="text-accent" aria-hidden />
            Sommaire
            <ChevronDown size={18} className="disclosure-icon ml-auto" aria-hidden />
          </button>
          <ol
            id={tocId}
            onKeyDown={(event) => {
              if (
                event.key !== "Escape" ||
                !expanded ||
                !toggle.current ||
                getComputedStyle(toggle.current).display === "none"
              )
                return;
              event.preventDefault();
              setExpanded(false);
              toggle.current.focus();
            }}
            className={cn("divide-y divide-bg-divider lg:block", !expanded && "hidden")}
          >
            {doc.sections.map((section, i) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex min-h-11 items-baseline gap-3 py-3 pr-2 text-sm text-text-muted hover:text-accent focus-visible:outline-offset-[-2px]"
                >
                  <span className="shrink-0 text-accent tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 max-w-[70ch] space-y-10">
          {doc.intro ? (
            <div className="[&>p:first-child]:mt-0">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                {doc.intro}
              </ReactMarkdown>
            </div>
          ) : null}
          {doc.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              tabIndex={-1}
              aria-labelledby={`${tocId}-heading-${section.id}`}
              className="target:[&>h2]:text-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4"
            >
              <h2
                id={`${tocId}-heading-${section.id}`}
                className="font-semibold text-text text-xl sm:text-2xl"
              >
                {section.heading}
              </h2>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                {section.body}
              </ReactMarkdown>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
