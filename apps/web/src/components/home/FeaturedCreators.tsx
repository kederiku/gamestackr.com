import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { CREATOR_GRADIENTS } from "@/lib/colors";

/** Stub creator pour la section "à la une". L'endpoint backend
 *  `/v1/creators/` existe (cf. openapi `creators_list`) mais le hook
 *  `useCreators` n'est pas exposé dans la factory `createApiHooks`. Plutôt
 *  qu'introduire un fetch ad-hoc dans la home, on garde 4 creators statiques
 *  alignés sur les `gradient`/initiales du design — la section est rendue
 *  identique à son futur état "branché". Quand le hook sera ajouté, il
 *  suffira de remplacer `CREATOR_STUBS` par `useCreators({ ordering: '-subs' })`. */
interface CreatorStub {
  slug: string;
  name: string;
  handle: string;
  bio: string;
  initials: string;
  gradient: string;
  /** Stats statiques pour le design — viendront du Creator serializer
   *  (champs `subscriber_count`, `games_covered_count`, `avg_rating`). */
  subs: string;
  gamesCovered: number;
  avgRating: number;
}

const CREATOR_STUBS: readonly CreatorStub[] = [
  {
    slug: "vykker",
    name: "Vykker",
    handle: "@vykker",
    bio: "Let's player narratif. Je joue lentement, je lis tous les codex, je pleure aux cinématiques. Spécialisé dans les RPG et l'horreur narrative.",
    initials: "V",
    gradient: CREATOR_GRADIENTS.vykker,
    subs: "248K",
    gamesCovered: 47,
    avgRating: 4.8,
  },
  {
    slug: "loot-vault",
    name: "Loot Vault",
    handle: "@lootvault",
    bio: "Speedruns, 100%, et chasses aux easter eggs. Si tu veux savoir où trouver les 47 chats cachés d'un open world, c'est ici.",
    initials: "L",
    gradient: CREATOR_GRADIENTS["loot-vault"],
    subs: "562K",
    gamesCovered: 89,
    avgRating: 4.6,
  },
  {
    slug: "kael",
    name: "Kael",
    handle: "@kael",
    bio: "Discussions et analyses de gameplay. Plus de réflexion, moins de cris.",
    initials: "K",
    gradient: CREATOR_GRADIENTS.kael,
    subs: "84K",
    gamesCovered: 22,
    avgRating: 4.9,
  },
  {
    slug: "pixel-academy",
    name: "Pixel Academy",
    handle: "@pixelacademy",
    bio: "Tutos, guides débutants et streams pédagogiques. Chaque épisode est une leçon.",
    initials: "PA",
    gradient: CREATOR_GRADIENTS["pixel-academy"],
    subs: "176K",
    gamesCovered: 38,
    avgRating: 4.7,
  },
] as const;

/**
 * Section "Creators à la une" de la home — refonte design.
 *
 * WHY : signale au visiteur que la plateforme repose sur des creators (vs
 *   un catalogue dépeuplé). Carousel horizontal de 4 cards 260px, chacune
 *   linkée vers la fiche creator (`/creators/<slug>`).
 * STRUCTURE :
 *   - Header row-style (titre cliquable + arrow + count)
 *   - Track horizontal scroll-snap
 *   - CreatorCard : avatar gradient + initiales, name + handle mono, bio
 *     clamp-2, stats footer (subs / jeux / note avg en accent-to)
 *
 * NOTE — données statiques pour cette première pass de refonte. À remplacer
 * par un hook `useCreators({ ordering: '-subscriber_count', limit: 8 })` une
 * fois que la factory `createApiHooks` exposera ce hook.
 */
export function FeaturedCreators() {
  return (
    <section className="mb-14">
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        <span className="mb-1.5 inline-block font-semibold font-mono text-[10px] text-accent-to uppercase tracking-[0.14em]">
          Communauté
        </span>
        <div className="flex items-baseline gap-3.5">
          <h2 className="font-display font-semibold text-[22px] text-text -tracking-[0.02em]">
            Creators à la une
          </h2>
          <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
            {CREATOR_STUBS.length}
          </span>
        </div>
      </header>
      <div className="no-scrollbar flex snap-x snap-proximity gap-3.5 overflow-x-auto scroll-px-4 px-4 py-1 sm:scroll-px-6 sm:px-6 lg:scroll-px-8 lg:px-8">
        {CREATOR_STUBS.map((c) => (
          <CreatorCard key={c.slug} creator={c} />
        ))}
      </div>
    </section>
  );
}

function CreatorCard({ creator }: { creator: CreatorStub }) {
  return (
    <Link
      to={`/creators/${creator.slug}`}
      className="group/creator flex w-[260px] shrink-0 snap-start flex-col gap-3.5 rounded-card border border-white/[0.05] bg-white/[0.025] p-[18px] transition-[border-color,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.04]"
    >
      <div className="flex items-center gap-3">
        {/* Avatar : ring-1 white/10 au repos → ring-accent-to/40 + scale au
         *  hover. Donne un signal "vivant" à la card sans déplacer le bloc. */}
        <span
          aria-hidden="true"
          className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold text-[21px] text-white ring-1 ring-white/10 transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] group-hover/creator:scale-[1.04] group-hover/creator:shadow-[0_0_0_3px_var(--color-accent-ring)]"
          style={{ background: creator.gradient }}
        >
          {creator.initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-[14px] text-text">{creator.name}</p>
          <p className="truncate font-mono text-[12px] text-text-muted">{creator.handle}</p>
        </div>
      </div>
      <p className="line-clamp-2 text-[12px] text-text-muted leading-[1.5]">
        {creator.bio}
      </p>
      <dl className="grid grid-cols-3 gap-2 border-white/[0.06] border-t pt-3">
        <CreatorStat label="Abonnés" value={creator.subs} />
        <CreatorStat label="Jeux" value={String(creator.gamesCovered)} />
        <CreatorStat
          label="Note"
          value={creator.avgRating.toFixed(1)}
          valueClassName="text-accent-to"
        />
      </dl>
    </Link>
  );
}

function CreatorStat({
  label,
  value,
  valueClassName = "text-text",
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div>
      <dd className={cn("font-display font-semibold text-[14px]", valueClassName)}>
        {value}
      </dd>
      <dt className="font-mono text-[10px] text-text-dim uppercase tracking-[0.06em]">
        {label}
      </dt>
    </div>
  );
}
