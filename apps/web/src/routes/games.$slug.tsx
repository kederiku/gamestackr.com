import { requireSlug, useGameReleaseSummary } from "@gamestackr/api-client";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, Calendar, ChevronLeft, Hash, PackageX, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { ChipsSection } from "@/components/ChipsSection";
import { EmptyState } from "@/components/EmptyState";
import { GameImage } from "@/components/GameImage";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { ReleasesSheet } from "@/components/ReleasesSheet";
import { HERO_HEIGHT } from "@/lib/dimensions";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: game, isLoading, isError } = useGame(slug);
  const [releasesSheetOpen, setReleasesSheetOpen] = useState(false);

  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.id);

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

  // Compact summary releases : appelé AVANT les early returns pour respecter
  // les rules of hooks (sinon "Rendered more hooks than during the previous
  // render" quand isLoading=true au premier tour puis false ensuite).
  const releases = game?.releases ?? [];
  const summary = useGameReleaseSummary(releases);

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

  const visiblePlatforms = summary.platformAbbreviations.slice(0, 5);
  const hiddenPlatforms = summary.platformAbbreviations.length - visiblePlatforms.length;

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const publishers = (game.companies ?? []).filter((c) => c.role === "PUBLISHER");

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
          {/* Vignette : gradient vertical (bottom) + gradient radial subtil sur les côtés.
              h-2/3 plutôt que h-1/2 : couvre plus la zone où le titre flotte par
              dessus (avec -mt-20) → meilleur contraste sur images claires. */}
          <div className="absolute right-0 bottom-0 left-0 h-2/3 bg-gradient-to-t from-bg via-bg/70 to-transparent" />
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
        // `relative z-10` : le hero parallax (motion.div avec transforms) crée
        // un stacking context qui peut faire passer l'image au-dessus du titre
        // selon le navigateur. On force le titre à rester par-dessus.
        className="relative z-10 mx-auto -mt-20 max-w-4xl px-4 sm:px-6 lg:px-8"
      >
        <h1
          className="font-bold text-3xl text-text sm:text-4xl"
          style={{ textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}
        >
          {game.name}
        </h1>

        {game.first_release_year || game.category !== "MAIN_GAME" || game.parent_game ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-muted">
            {game.first_release_year ? <span>{game.first_release_year}</span> : null}
            {game.category !== "MAIN_GAME" ? (
              <span className="rounded bg-bg-elevated px-2 py-0.5 font-medium text-text-dim text-xs uppercase tracking-wider">
                {game.category}
              </span>
            ) : null}
            {game.parent_game ? (
              <button
                type="button"
                onClick={() => navigate(`/games/${game.parent_game?.slug}`)}
                className="text-accent-from underline-offset-4 hover:underline"
              >
                {game.category === "DLC" || game.category === "EXPANSION"
                  ? `DLC de ${game.parent_game.name}`
                  : `Remake de ${game.parent_game.name}`}
              </button>
            ) : null}
          </div>
        ) : null}

        {game.description ? (
          <p className="mt-4 text-base text-text-muted leading-7">{game.description}</p>
        ) : null}

        <PlaylistsSection gameId={game.id} />

        <ChipsSection
          title="Genres"
          items={(game.genres ?? []).map((g) => ({ id: g.id, label: g.name }))}
          onSelect={(g) => navigate(`/browse?genre=${g.id}`)}
        />
        <ChipsSection
          title="Franchise"
          items={(game.franchises ?? []).map((f) => ({ id: f.id, label: f.name }))}
          onSelect={(f) => navigate(`/browse?franchise=${f.id}`)}
        />
        <ChipsSection
          title="Tags"
          items={(game.tags ?? []).map((t) => ({ id: t.id, label: t.name }))}
          onSelect={(t) => navigate(`/browse?tag=${t.id}`)}
        />
        <ChipsSection
          title="Studios"
          items={developers.map((c) => ({ id: c.company.id, label: c.company.name }))}
        />
        <ChipsSection
          title="Éditeurs"
          items={publishers.map((c) => ({ id: `pub-${c.company.id}`, label: c.company.name }))}
        />

        {releases.length > 0 ? (
          <section className="mt-5">
            <button
              type="button"
              onClick={() => setReleasesSheetOpen(true)}
              className="group flex w-full items-center justify-between gap-3 rounded-xl bg-bg-elevated p-4 text-left transition-colors hover:bg-bg-hover"
              aria-label={`Voir les ${releases.length} versions disponibles`}
            >
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-text-muted text-xs uppercase tracking-wider">
                  Plateformes & sortie
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {visiblePlatforms.map((abbr) => (
                    <span
                      key={abbr}
                      className="rounded bg-bg px-1.5 py-0.5 font-medium text-text text-xs"
                    >
                      {abbr}
                    </span>
                  ))}
                  {hiddenPlatforms > 0 ? (
                    <span className="text-text-dim text-xs">+{hiddenPlatforms} autres</span>
                  ) : null}
                </div>
                <div className="mt-1 text-text-dim text-xs">
                  {summary.earliestYear ? `${summary.earliestYear} · ` : ""}
                  {releases.length} version{releases.length > 1 ? "s" : ""}
                  {summary.worldwideCount > 0 && summary.regionalCount > 0
                    ? ` (${summary.worldwideCount} mondial${summary.worldwideCount > 1 ? "es" : "e"} + ${summary.regionalCount} régional${summary.regionalCount > 1 ? "es" : "e"})`
                    : summary.worldwideCount > 0
                      ? " mondial" + (summary.worldwideCount > 1 ? "es" : "e")
                      : ` régional${releases.length > 1 ? "es" : "e"}`}
                </div>
              </div>
              <ArrowUpRight
                size={18}
                className="shrink-0 text-text-dim transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </button>
          </section>
        ) : null}

        {game.age_ratings && game.age_ratings.length > 0 ? (
          <section className="mt-5">
            <h2 className="mb-2 font-semibold text-text-muted text-xs uppercase tracking-wider">
              Classification
            </h2>
            <div className="flex flex-wrap gap-2">
              {game.age_ratings.map((r) => (
                <div
                  key={`${r.age_rating.organization}-${r.age_rating.code}`}
                  className="flex items-center gap-2 rounded-lg bg-bg-elevated px-3 py-1.5"
                >
                  {r.age_rating.image ? (
                    <img
                      src={r.age_rating.image}
                      alt={r.age_rating.label}
                      className="size-6 rounded"
                    />
                  ) : (
                    <ShieldAlert size={16} className="text-text-dim" />
                  )}
                  <span className="font-semibold text-sm text-text">{r.age_rating.label}</span>
                  {r.descriptors.length > 0 ? (
                    <span className="text-text-dim text-xs">
                      {r.descriptors.map((d) => d.label).join(", ")}
                    </span>
                  ) : null}
                </div>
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

      {game.children && game.children.length > 0 ? (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className="mt-10 px-4 sm:px-6 lg:px-8"
        >
          <h2 className="mb-3 font-bold text-lg text-text">DLC & extensions</h2>
          <ul className="flex flex-wrap gap-2">
            {game.children.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/games/${c.slug}`)}
                  className="rounded-lg bg-bg-elevated px-3 py-2 text-sm transition-colors hover:bg-bg-hover"
                >
                  <span className="font-medium text-text">{c.name}</span>
                  {c.category !== "MAIN_GAME" ? (
                    <span className="ml-2 text-text-dim text-xs">{c.category}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </motion.section>
      ) : null}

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

      <ReleasesSheet
        open={releasesSheetOpen}
        onClose={() => setReleasesSheetOpen(false)}
        gameName={game.name}
        releases={releases}
      />
    </div>
  );
}
