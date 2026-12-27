"use client";

/**
 * Adapted from Kokonut UI Empty State, MIT, @kokonutui.
 * Source: https://kokonutui.com/r/empty-state.json (retrieved 2026-12-04).
 * Retains the layered document drawing; demo project/import state is removed.
 * Actions are supplied by the real workspace rather than simulated locally.
 */
import { FileText } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export default function EmptyState({ title, description, children, className }: {
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [primed, setPrimed] = useState(false);
  return (
    <div data-kokonut-empty-state className={cn("flex flex-col items-center justify-center px-5 py-12 text-center", className)}>
      <div aria-hidden="true" className="relative mb-5 h-[92px] w-[150px]">
        {[-1, 1].map(side => (
          <motion.div
            key={side}
            initial={false}
            animate={{ rotate: reduceMotion ? 0 : side * 7.5 * (primed ? 1.15 : 1), x: reduceMotion ? side * 12 : side * 22, y: 6 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-4 top-2 h-[76px] rounded-2xl border border-border bg-muted"
          />
        ))}
        <motion.div
          initial={false}
          animate={{ y: !reduceMotion && primed ? -4 : 0 }}
          transition={{ duration: 0.18 }}
          className="absolute inset-x-4 top-0 flex h-20 flex-col justify-between rounded-2xl border border-dashed border-border bg-card p-3 shadow-sm"
        >
          <FileText className="size-6 text-muted-foreground" />
          <span className="flex flex-col gap-1.5">
            <span className="h-1.5 w-14 rounded-full bg-muted" />
            <span className="h-1.5 w-9 rounded-full bg-muted" />
          </span>
        </motion.div>
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2" onFocus={() => setPrimed(true)} onBlur={() => setPrimed(false)} onMouseEnter={() => setPrimed(true)} onMouseLeave={() => setPrimed(false)}>{children}</div>}
    </div>
  );
}
