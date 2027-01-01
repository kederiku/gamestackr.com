import { motion } from "framer-motion";
import { type ReactNode, useState } from "react";

/** Les requêtes d’une rangée attendent la proximité du viewport. Une fois montée, elle le reste. */
export function LazyHomeRow({ eager, children }: { eager?: boolean; children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  if (eager || visible) return children;
  return (
    <motion.section
      aria-hidden
      className="mb-7 min-h-[280px]"
      viewport={{ once: true, margin: "120px 0px" }}
      onViewportEnter={() => setVisible(true)}
    />
  );
}
