import { LegalDocument } from "@/components/LegalDocument";
import { termsDoc } from "@/content/legal/terms";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CguPage() {
  useDocumentMeta({
    title: termsDoc.title,
    description: termsDoc.description,
    ogType: "article",
  });
  return <LegalDocument doc={termsDoc} />;
}
