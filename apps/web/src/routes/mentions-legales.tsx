import { LegalDocument } from "@/components/LegalDocument";
import { legalNoticeDoc } from "@/content/legal/legalNotice";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function MentionsLegalesPage() {
  useDocumentMeta({
    title: legalNoticeDoc.title,
    description: legalNoticeDoc.description,
    ogType: "article",
  });
  return <LegalDocument doc={legalNoticeDoc} />;
}
