import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { CreatorAvatar } from "@/components/CreatorAvatar";

type Creator = components["schemas"]["Creator"];

export function CreatorHero({ creator }: { creator: Creator }) {
  return (
    <header className="flex flex-col items-start gap-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:py-7">
      <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={104} />
      <div className="w-full min-w-0 sm:flex-1">
        <h1 className="h-display-xl">{creator.name}</h1>
      </div>
      {creator.channel_url && (
        <a
          href={creator.channel_url}
          target="_blank"
          rel="noopener noreferrer"
          className="action-secondary"
        >
          Chaîne YouTube
          <ExternalLink size={16} aria-hidden />
        </a>
      )}
    </header>
  );
}
