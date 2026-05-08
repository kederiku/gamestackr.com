import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useCountries } from "@/api/queries";
import { CoverLightbox, type LightboxCover } from "../CoverLightbox";
import { ReleaseCard } from "./ReleaseCard";

type GameDetail = components["schemas"]["GameDetail"];

interface TabVersionsProps {
  game: GameDetail;
}

/** Onglet "Versions" : releases groupées par plateforme + classification
 * détaillée. Remplace l'ancien <ReleasesSheet> ouvert depuis la fiche : le
 * contenu est désormais inline. */
export function TabVersions({ game }: TabVersionsProps) {
  const releases = game.releases ?? [];
  const groupedByPlatform = useGroupedReleasesByPlatform(releases);
  const { data: allCountries } = useCountries();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  return (
    <div>
      {releases.length > 0 ? (
        <section>
          <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Plateformes & sortie
          </h2>
          <div className="space-y-5">
            {groupedByPlatform.map((group) => (
              <div key={group.platform.id}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded bg-bg-elevated px-1.5 py-0.5 font-medium text-text text-xs">
                    {group.platform.abbreviation || group.platform.name}
                  </span>
                  <span className="text-text-muted text-xs">{group.platform.name}</span>
                </div>
                <div className="space-y-2">
                  {group.items.map((release) => (
                    <ReleaseCard
                      key={release.id}
                      release={release}
                      gameName={game.name}
                      countriesByCode={countriesByCode}
                      onOpenLightbox={handleOpenLightbox}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="text-sm text-text-muted">Aucune version référencée pour ce jeu.</p>
      )}

      {game.age_ratings && game.age_ratings.length > 0 ? (
        <section className="mt-7">
          <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
            Classification détaillée
          </h2>
          <div className="space-y-2">
            {game.age_ratings.map((r) => (
              <div
                key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
                className="flex items-start gap-3 rounded-xl bg-bg-elevated/60 p-3 ring-1 ring-bg-divider/40"
              >
                {r.age_rating.image ? (
                  <img
                    src={r.age_rating.image}
                    alt={r.age_rating.label}
                    className="size-10 shrink-0 rounded"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded bg-bg">
                    <ShieldAlert size={20} className="text-text-dim" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold text-sm text-text">{r.age_rating.label}</span>
                    <span className="text-text-dim text-xs">
                      {r.age_rating.organization.code} · {r.age_rating.code}
                    </span>
                  </div>
                  {r.descriptors.length > 0 ? (
                    <p className="mt-1 text-sm text-text-muted">
                      {r.descriptors.map((d) => d.label).join(", ")}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}
