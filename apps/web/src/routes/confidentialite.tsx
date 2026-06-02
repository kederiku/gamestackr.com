import { LegalDocument } from "@/components/LegalDocument";
import { privacyDoc } from "@/content/legal/privacy";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function ConfidentialitePage() {
  useDocumentMeta({
    title: privacyDoc.title,
    description: privacyDoc.description,
    ogType: "article",
  });
  return <LegalDocument doc={privacyDoc} />;
}
