import { LegalDocument } from "@/components/LegalDocument";
import { cookiesDoc } from "@/content/legal/cookies";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CookiesPage() {
  useDocumentMeta({
    title: cookiesDoc.title,
    description: cookiesDoc.description,
    ogType: "article",
  });
  return <LegalDocument doc={cookiesDoc} />;
}
