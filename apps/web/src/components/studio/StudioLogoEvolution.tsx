import type { components } from "@gamestackr/api-types";
import { motion, useReducedMotion } from "framer-motion";
import { useMemo, useState } from "react";
import { CoverLightbox, type LightboxCover } from "@/components/CoverLightbox";
import { cn } from "@/lib/cn";

type CompanyDetail = components["schemas"]["CompanyDetail"];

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
  // `null` = lightbox fermée. Sinon = index de l'image cliquée dans
  // `lightboxImages` (qui exclut les items sans imageUrl pour éviter un
  // décalage d'index entre la frise visible et le set du lightbox).
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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

  // Sous-set pour le lightbox : seuls les items avec une vraie image
  // ouvrent. Les placeholders "sans image" restent affichés mais non
  // cliquables (cf. LogoCell ci-dessous).
  const lightboxImages: LightboxCover[] = useMemo(
    () =>
      items
        .filter((it): it is LogoCellItem & { imageUrl: string } => Boolean(it.imageUrl))
        .map((it) => ({
          url: it.imageUrl,
          // `type` est affiché en haut-gauche du lightbox comme label —
          // on y met les dates ("1994–2002", "Actuel") plutôt qu'un label
          // sémantique ; l'utilisateur voit immédiatement de quelle
          // période vient le logo qu'il regarde.
          type: it.dates,
          alt: it.comment || `Logo ${company.name} (${it.dates})`,
        })),
    // biome-ignore lint/correctness/useExhaustiveDependencies: `items` est recalculé à chaque render mais sa shape ne change qu'avec `company.logo_history` / `company.logo_url`, déjà couvert
    [items, company.name],
  );

  if (items.length === 0) return null;

  // Map d'un item key → index dans `lightboxImages` (skip les placeholders).
  // Nécessaire pour passer le bon `initialIndex` au lightbox quand l'user
  // clique sur un item au milieu de la frise.
  const keyToLightboxIndex = new Map<string, number>();
  let lbIdx = 0;
  for (const it of items) {
    if (it.imageUrl) {
      keyToLightboxIndex.set(it.key, lbIdx);
      lbIdx += 1;
    }
  }

  return (
    <section aria-labelledby="studio-logo-evolution-heading">
      <header className="mb-4">
        <h2
          id="studio-logo-evolution-heading"
          className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[24px]"
        >
          Évolution du logo{" "}
          <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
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
            onOpenLightbox={
              item.imageUrl
                ? () => setLightboxIndex(keyToLightboxIndex.get(item.key) ?? 0)
                : undefined
            }
          />
        ))}
      </ol>

      <CoverLightbox
        covers={lightboxImages}
        initialIndex={lightboxIndex ?? 0}
        open={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />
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
  /** Si défini, le logo devient un `<button>` cliquable qui ouvre le
   *  lightbox. `undefined` (cas placeholder "sans image") → div statique. */
  onOpenLightbox?: () => void;
}

function LogoCell({ item, index, reduceMotion, onOpenLightbox }: LogoCellProps) {
  // Cap delay à 400ms — au-delà la cascade perd son sens visuel.
  const delay = Math.min(index * 0.05, 0.4);

  const ringClass = item.isCurrent
    ? "ring-2 ring-accent-to/40 ring-offset-2 ring-offset-bg"
    : "ring-1 ring-white/[0.06]";

  const logoVisual = (
    <div
      className={cn(
        "size-28 overflow-hidden rounded-xl bg-bg-elevated transition-shadow",
        ringClass,
        onOpenLightbox && "group-hover/logo-cell:ring-accent-to/40",
      )}
    >
      {item.imageUrl ? (
        <img
          src={item.imageUrl}
          alt={item.comment || "Logo studio"}
          width={112}
          height={112}
          loading="lazy"
          className="size-full object-contain p-2 transition-transform duration-300 ease-[var(--ease-out)] group-hover/logo-cell:scale-[1.06]"
        />
      ) : (
        // Placeholder gris pour les entrées text-only (cf. démo seed
        // Insomniac sans image dispo).
        <div
          aria-hidden="true"
          className="flex size-full items-center justify-center bg-bg-chip font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]"
        >
          sans image
        </div>
      )}
    </div>
  );

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={reduceMotion ? undefined : { duration: 0.25, delay, ease: "easeOut" }}
      className="flex w-[120px] shrink-0 snap-start flex-col items-center gap-2 sm:w-auto"
    >
      {onOpenLightbox ? (
        <button
          type="button"
          onClick={onOpenLightbox}
          aria-label={`Agrandir le logo (${item.dates})`}
          className="group/logo-cell cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          {logoVisual}
        </button>
      ) : (
        logoVisual
      )}
      <p className="text-center font-medium font-mono text-[11px] text-text-muted tabular-nums tracking-[0.02em]">
        {item.dates}
      </p>
    </motion.li>
  );
}

/** Format "1994–2002" ou "Depuis 1994" ou "Avant 2002" ou "—" selon
 *  les valeurs présentes. */
function formatDateRange(from: number | null | undefined, to: number | null | undefined): string {
  if (from && to) return `${from}–${to}`;
  if (from) return `Depuis ${from}`;
  if (to) return `Avant ${to}`;
  return "—";
}
