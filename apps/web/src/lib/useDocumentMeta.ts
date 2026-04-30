import { useEffect } from "react";

interface DocumentMeta {
  title?: string;
  description?: string;
  ogImage?: string;
}

const DEFAULT_TITLE = "Gamestackr";
const DEFAULT_DESCRIPTION = "Votre catalogue de jeux et de walkthroughs vidéo.";

function setMeta(name: string, content: string, attr: "name" | "property" = "name") {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

/**
 * Met à jour `document.title` et les meta tags (description, og:title, og:image)
 * pour la page courante. Restaure les valeurs par défaut au démontage.
 */
export function useDocumentMeta({ title, description, ogImage }: DocumentMeta) {
  useEffect(() => {
    const finalTitle = title ? `${title} — Gamestackr` : DEFAULT_TITLE;
    const finalDescription = description ?? DEFAULT_DESCRIPTION;

    document.title = finalTitle;
    setMeta("description", finalDescription);
    setMeta("og:title", finalTitle, "property");
    setMeta("og:description", finalDescription, "property");
    if (ogImage) setMeta("og:image", ogImage, "property");

    return () => {
      document.title = DEFAULT_TITLE;
      setMeta("description", DEFAULT_DESCRIPTION);
      setMeta("og:title", DEFAULT_TITLE, "property");
      setMeta("og:description", DEFAULT_DESCRIPTION, "property");
    };
  }, [title, description, ogImage]);
}
