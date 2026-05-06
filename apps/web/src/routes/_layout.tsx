import { motion } from "framer-motion";
import { Outlet, useLocation } from "react-router";
import { Toaster } from "sonner";
import { BackToTop } from "@/components/BackToTop";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { useEffectiveTheme } from "@/lib/theme-store";

export default function AppLayout() {
  const location = useLocation();
  const theme = useEffectiveTheme();
  return (
    <div className="flex min-h-screen flex-col bg-bg">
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
        theme={theme}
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
