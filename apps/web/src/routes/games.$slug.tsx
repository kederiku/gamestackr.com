import { requireSlug } from "@gamestackr/api-client";
import { motion, useScroll, useTransform } from "framer-motion";
import { Calendar, ChevronLeft, Hash, PackageX } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { GameImage } from "@/components/GameImage";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { HERO_HEIGHT } from "@/lib/dimensions";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: game, isLoading, isError } = useGame(slug);

  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.slug);

  const heroAsset = game?.assets?.find((a) => a.type === "HERO") ?? game?.assets?.[0];
  useDocumentMeta({
    title: game?.name,
    description: game?.description ?? undefined,
    ogImage: heroAsset?.image,
  });

  const { scrollY } = useScroll();
  // Clamp explicite pour éviter scale/translate aberrants en cas d'over-scroll
  // (top : bounce iOS, bottom : scrollY > HERO_HEIGHT)
  const heroScale = useTransform(scrollY, [-HERO_HEIGHT, 0], [1.5, 1], { clamp: true });
  const heroY = useTransform(scrollY, [0, HERO_HEIGHT], [0, HERO_HEIGHT * 0.4], {
    clamp: true,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="size-10 animate-spin rounded-full border-2 border-accent-to border-t-transparent" />
      </div>
    );
  }

  if (isError || !game) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          icon={PackageX}
          title="Jeu introuvable"
          description="Ce jeu n'existe pas ou a été retiré du catalogue."
        />
      </div>
    );
  }

  const otherFranchiseGames = (franchiseGames?.results ?? []).filter((g) => g.id !== game.id);

  return (
    <div className="pb-12">
      {/* Hero with parallax */}
      <div className="relative mx-auto max-w-7xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 z-10 flex size-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-opacity hover:opacity-80"
          aria-label="Retour"
        >
          <ChevronLeft size={22} strokeWidth={2.5} />
        </button>
        <div className="relative overflow-hidden" style={{ height: HERO_HEIGHT }}>
          <motion.div style={{ scale: heroScale, y: heroY }} className="size-full">
            <GameImage
              slug={requireSlug(game)}
              name={game.name}
              assets={game.assets}
              preferredType="HERO"
              aspectRatio="landscape"
              className="size-full rounded-none"
            />
          </motion.div>
          {/* Vignette : gradient vertical (bottom) + gradient radial subtil sur les côtés */}
          <div className="absolute right-0 bottom-0 left-0 h-1/2 bg-gradient-to-t from-bg via-bg/70 to-transparent" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 50%, rgba(10,10,10,0.5) 100%)",
            }}
          />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="mx-auto -mt-20 max-w-4xl px-4 sm:px-6 lg:px-8"
      >
        <h1
          className="font-bold text-3xl text-text sm:text-4xl"
          style={{ textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}
        >
          {game.name}
        </h1>

        {game.description ? (
          <p className="mt-4 text-base text-text-muted leading-7">{game.description}</p>
        ) : null}

        <PlaylistsSection gameId={game.id} />

        {game.genres && game.genres.length > 0 ? (
          <section className="mt-7">
            <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Genres
            </h2>
            <div className="flex flex-wrap gap-2">
              {game.genres.map((g) => (
                <Chip
                  key={g.id}
                  label={g.name}
                  onClick={() => navigate(`/browse?genre=${g.slug}`)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {game.franchises && game.franchises.length > 0 ? (
          <section className="mt-5">
            <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Franchise
            </h2>
            <div className="flex flex-wrap gap-2">
              {game.franchises.map((f) => (
                <Chip
                  key={f.id}
                  label={f.name}
                  onClick={() => navigate(`/browse?franchise=${f.slug}`)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {game.tags && game.tags.length > 0 ? (
          <section className="mt-5">
            <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Tags
            </h2>
            <div className="flex flex-wrap gap-2">
              {game.tags.map((t) => (
                <Chip key={t.id} label={t.name} onClick={() => navigate(`/browse?tag=${t.slug}`)} />
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-7 flex gap-4 rounded-xl bg-bg-elevated p-4">
          <div className="flex items-center gap-1.5 text-text-dim text-xs">
            <Hash size={12} strokeWidth={2} />
            <span>{game.id}</span>
          </div>
          {game.created_at ? (
            <div className="flex items-center gap-1.5 text-text-dim text-xs">
              <Calendar size={12} strokeWidth={2} />
              <span>
                {new Date(game.created_at).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>
          ) : null}
        </div>
      </motion.div>

      {otherFranchiseGames.length > 0 && primaryFranchise ? (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="mt-10"
        >
          <h2 className="mb-3 px-4 font-bold text-lg text-text sm:px-6 lg:px-8">
            Plus de {primaryFranchise.name}
          </h2>
          <Carousel games={otherFranchiseGames} />
        </motion.section>
      ) : null}
    </div>
  );
}
