import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { CreatorAvatar } from "@/components/CreatorAvatar";

type Creator = components["schemas"]["Creator"];

export function CreatorHero({ creator }: { creator: Creator }) {
  return (
    <header className="flex items-center gap-4 pt-2 pb-4 sm:gap-6 sm:py-6">
      <div className="shrink-0 max-sm:[&>*]:size-20! max-sm:[&>span]:text-3xl!">
        <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} size={104} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <h1 className="h-display-xl min-w-0 wrap-anywhere">{creator.name}</h1>
        {creator.channel_url && (
          <a
            href={creator.channel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="action-secondary shrink-0 max-sm:bg-transparent max-sm:p-0 max-sm:text-text-muted"
          >
            Chaîne YouTube
            <ExternalLink size={16} aria-hidden />
          </a>
        )}
      </div>
    </header>
  );
}
