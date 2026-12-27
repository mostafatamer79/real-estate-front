"use client";

import { forwardRef, useId, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useIsPresent, useReducedMotion } from "motion/react";

export const spiderSpring = { type: "spring", stiffness: 240, damping: 29, mass: .8 } as const;

export function SpiderTransition({ children, className }: { children: ReactNode; className: string }) {
  const id = useId();
  const reduced = useReducedMotion();
  return <MotionConfig reducedMotion="user"><LayoutGroup id={id}>
    <motion.div layout id="service-spider" tabIndex={-1} className={className}
      transition={{ layout: reduced ? { duration: 0 } : spiderSpring }}>
      <AnimatePresence initial={false} mode="popLayout">{children}</AnimatePresence>
    </motion.div>
  </LayoutGroup></MotionConfig>;
}

export const SpiderScene = forwardRef<HTMLDivElement, { children: ReactNode }>(function SpiderScene({ children }, ref) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  return <motion.div ref={ref} layout="position" className="relative w-full"
    inert={!present} aria-hidden={!present || undefined} data-spider-scene={present ? "active" : "exiting"}
    initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: reduced ? 0 : -12 }}
    transition={{ duration: reduced ? 0 : .32, ease: [.22, 1, .36, 1] }}>
    {children}
  </motion.div>;
});
