import { DisclosureButton, DisclosurePanel, useDisclosure } from "@/components/Disclosure";
import { useDisplayPrefsStore } from "@/prefs/store";

interface MobileMetaAccordionProps {
  children: React.ReactNode;
  /** Aperçu (année, studio, plateformes…) affiché uniquement lorsque le panneau est fermé. */
  teaser?: string;
}

/** Sur mobile, mémoriser le choix d’afficher les informations de la fiche en entier. */
export function MobileMetaAccordion({ children, teaser }: MobileMetaAccordionProps) {
  const open = useDisplayPrefsStore((s) => s.gameDetailMetaExpanded);
  const setOpen = useDisplayPrefsStore((s) => s.setGameDetailMetaExpanded);
  const disclosure = useDisclosure("game-meta-accordion-panel", open, () => setOpen(!open));

  return (
    <div className="border-bg-divider border-y">
      <DisclosureButton
        {...disclosure}
        teaser={teaser}
        className="min-h-11 rounded-button px-1 py-3 hover:bg-bg-elevated active:bg-bg-chip"
      >
        <span className="font-medium text-sm text-text">Détails du jeu</span>
      </DisclosureButton>
      <DisclosurePanel {...disclosure} className="pb-4">
        {children}
      </DisclosurePanel>
    </div>
  );
}
