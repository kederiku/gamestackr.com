import type { components } from "@gamestackr/api-types";
import { motion, useReducedMotion } from "framer-motion";

type CompanyDetail = components["schemas"]["CompanyDetail"];
type CompanyLogoHistory = components["schemas"]["CompanyLogoHistory"];

interface StudioLogoEvolutionProps {
  company: CompanyDetail;
}

/**
 * Frise chronologique des versions de logo d'un studio.
 *
 * WHY : feature éditoriale enrichie. Permet de visualiser l'évolution de
 *   l'identité visuelle d'un studio (utile pour les studios anciens :
 *   Nintendo 1889 → 2024). Logo actuel toujours en bout de liste avec
 *   label "Actuel" et ring accent. Rendu uniquement si au moins une
 *   entrée `logo_history` OU `logo_url` courant.
 * STRUCTURE :
 *   - `<ol>` horizontal scrollable mobile (snap-x), grid wrap desktop
 *   - Chaque cellule : thumbnail 80×80 + range années (format
 *     "1994–2002" / "Depuis 1994" / "Avant 2002" / "—")
 *   - Anim stagger 50ms cascade (cap 400ms), reduced-motion aware
 *   - Sous-composant interne `LogoCell`
 * DEPS : props `company` (CompanyDetail), framer-motion.
 */
export function StudioLogoEvolution({ company }: StudioLogoEvolutionProps) {
  const reduceMotion = useReducedMotion();

  const history = company.logo_history ?? [];
  const hasCurrent = Boolean(company.logo_url);

  // On combine history + (logo courant en bout) pour une frise unifiée.
  const items: LogoCellItem[] = [
    ...history.map((h) => ({
      key: `h-${h.id}`,
      imageUrl: h.image_url,
      dates: formatDateRange(h.valid_from_year, h.valid_to_year),
      comment: h.comment,
      isCurrent: false,
    })),
  ];
  if (hasCurrent) {
    items.push({
      key: "current",
      imageUrl: company.logo_url,
      dates: "Actuel",
      comment: "",
      isCurrent: true,
    });
  }

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="studio-logo-evolution-heading">
      <header className="mb-4">
        <h2
          id="studio-logo-evolution-heading"
          className="font-semibold text-text text-2xl tracking-tight"
        >
          Évolution du logo{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({items.length})
          </span>
        </h2>
      </header>

      <ol
        // Scrollable horizontal en mobile (- snap subtil), grille à partir
        // de sm. `-mx-4 px-4` permet au scroll de "déborder" jusqu'au bord
        // visuel sans casser l'alignement éditorial.
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-x-visible sm:px-0"
      >
        {items.map((item, i) => (
          <LogoCell
            key={item.key}
            item={item}
            index={i}
            reduceMotion={reduceMotion}
          />
        ))}
      </ol>
    </section>
  );
}

interface LogoCellItem {
  key: string;
  imageUrl: string | null | undefined;
  dates: string;
  comment: string | undefined;
  isCurrent: boolean;
}

interface LogoCellProps {
  item: LogoCellItem;
  index: number;
  reduceMotion: boolean | null;
}

function LogoCell({ item, index, reduceMotion }: LogoCellProps) {
  // Cap delay à 400ms — au-delà la cascade perd son sens visuel.
  const delay = Math.min(index * 0.05, 0.4);
  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={
        reduceMotion ? undefined : { duration: 0.25, delay, ease: "easeOut" }
      }
      className="flex w-[88px] shrink-0 snap-start flex-col items-center gap-1.5 sm:w-auto"
    >
      <div
        className={
          item.isCurrent
            ? "size-20 overflow-hidden rounded-xl bg-bg-elevated ring-2 ring-accent-to/40 ring-offset-2 ring-offset-bg"
            : "size-20 overflow-hidden rounded-xl bg-bg-elevated ring-1 ring-bg-divider/50"
        }
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.comment || "Logo studio"}
            width={80}
            height={80}
            loading="lazy"
            className="size-full object-contain p-1"
          />
        ) : (
          // Placeholder gris pour les entrées text-only (cf. démo seed
          // Insomniac sans image dispo).
          <div
            aria-hidden="true"
            className="flex size-full items-center justify-center bg-bg-chip text-[10px] text-text-dim uppercase tracking-wider"
          >
            sans image
          </div>
        )}
      </div>
      <p className="text-center font-medium text-[11px] text-text-muted tabular-nums">
        {item.dates}
      </p>
    </motion.li>
  );
}

/** Format "1994–2002" ou "Depuis 1994" ou "Avant 2002" ou "—" selon
 *  les valeurs présentes. */
function formatDateRange(
  from: number | null | undefined,
  to: number | null | undefined,
): string {
  if (from && to) return `${from}–${to}`;
  if (from) return `Depuis ${from}`;
  if (to) return `Avant ${to}`;
  return "—";
}
