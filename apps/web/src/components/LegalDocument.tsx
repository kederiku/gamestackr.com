import type { LegalDoc } from "@gamestackr/api-client";
import type { ComponentProps } from "react";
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
  p: ({ children }) => (
    <p className="mt-3 text-[15px] text-text-muted leading-relaxed">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-text-muted leading-relaxed">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] text-text-muted leading-relaxed">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="marker:text-text-faint">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-text">{children}</strong>,
  h3: ({ children }) => (
    <h3 className="mt-6 font-display font-semibold text-base text-text">{children}</h3>
  ),
  a: ({ href, children }) => {
    // Liens internes → react-router (SPA), externes → nouvel onglet sécurisé.
    if (href?.startsWith("/")) {
      return (
        <Link to={href} className="text-accent-to underline-offset-2 hover:underline">
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-to underline-offset-2 hover:underline"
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
  return (
    <article className={cn("mx-auto max-w-3xl px-4 py-10 sm:py-14", className)}>
      <h1 className="font-display font-semibold text-3xl text-text tracking-tight">{doc.title}</h1>
      <p className="mt-2 text-sm text-text-faint">
        {/* updatedAt est une date seule "YYYY-MM-DD" (cf. serializer back).
            new Date("YYYY-MM-DD") la parse en UTC et décale le jour affiché
            dans les fuseaux négatifs → on force minuit LOCAL en suffixant. */}
        Dernière mise à jour : {DATE_FMT.format(new Date(`${doc.updatedAt.slice(0, 10)}T00:00:00`))}
      </p>

      {doc.intro ? (
        <div className="mt-6">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
            {doc.intro}
          </ReactMarkdown>
        </div>
      ) : null}

      {/* Sommaire — navigation interne par ancres. */}
      <nav
        aria-label="Sommaire"
        className="mt-8 rounded-xl border border-bg-divider bg-bg-elevated/40 p-4"
      >
        <ol className="space-y-1.5 text-sm">
          {doc.sections.map((section, i) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="text-text-muted underline-offset-2 hover:text-text hover:underline"
              >
                {i + 1}. {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-10">
        {doc.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="font-display font-semibold text-text text-xl tracking-tight">
              {section.heading}
            </h2>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
              {section.body}
            </ReactMarkdown>
          </section>
        ))}
      </div>
    </article>
  );
}
