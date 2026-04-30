import { cn } from "@/lib/cn";

interface VideoEmbedProps {
  youtubeId: string;
  className?: string;
}

/** Player YouTube embed (autoplay direct, ratio 16:9 du parent). */
export function VideoEmbed({ youtubeId, className }: VideoEmbedProps) {
  return (
    <div className={cn("aspect-video w-full overflow-hidden rounded-xl bg-black", className)}>
      <iframe
        src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="size-full border-0"
      />
    </div>
  );
}
