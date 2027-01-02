import { easeOut, motionDuration } from "@/lib/motion";
import { useReducedMotion } from "@/lib/useReducedMotion";

const step = {
  initial: "enter",
  animate: "center",
  exit: "exit",
  variants: {
    enter: (direction = 1) => ({ opacity: 0, x: direction * 16 }),
    center: { opacity: 1, x: 0 },
    exit: (direction = 1) => ({
      opacity: 0,
      x: direction * -12,
      transition: { duration: motionDuration.fast, ease: easeOut },
    }),
  },
  transition: { duration: motionDuration.normal, ease: easeOut },
};

const instant = {
  initial: false,
  animate: step.variants.center,
  transition: { duration: 0 },
} as const;

/** AnimatePresence transmet la direction du changement à l’étape sortante. */
export function useAuthStepMotion() {
  return useReducedMotion() ? instant : step;
}
