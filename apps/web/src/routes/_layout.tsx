import { AnimatePresence, motion } from "framer-motion";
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
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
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
