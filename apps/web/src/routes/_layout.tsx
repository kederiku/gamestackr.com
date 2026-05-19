import { motion } from "framer-motion";
import { Outlet, ScrollRestoration, useLocation } from "react-router";
import { Toaster } from "sonner";
import { BackToTop } from "@/components/BackToTop";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

export default function AppLayout() {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      {/* Scroll-to-top sur nav forward + restauration sur back/forward.
       *  Sans ça, naviguer depuis la home scrollée vers /games/:slug
       *  laisse l'utilisateur au milieu de la page détail.
       *
       *  IMPORTANT : tout `setSearchParams` / `navigate` / `<Link>` qui
       *  modifie l'URL SANS être une vraie nav vers une nouvelle page
       *  doit passer `preventScrollReset: true` (filtres browse, tabs
       *  in-page, scroll-spy `?tab=`, etc.) — sinon ScrollRestoration
       *  remet le scroll à zéro à chaque keystroke / clic filtre. */}
      <ScrollRestoration />
      <Header />
      <main className="flex-1">
        {/* Fade-in léger sur chaque page (clé = pathname → remount à la
         * navigation), SANS AnimatePresence/exit. L'`exit` provoquait un
         * "flash" : page A fade out → unmount → page B fade in. Avec ce
         * pattern, page A disparaît instantanément et page B apparaît
         * doucement → transition fluide perçue. */}
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
        >
          <Outlet />
        </motion.div>
      </main>
      <Footer />
      <BackToTop />
      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{
          style: {
            background: "var(--color-bg-elevated)",
            border: "1px solid var(--color-bg-divider)",
            color: "var(--color-text)",
          },
        }}
      />
    </div>
  );
}
