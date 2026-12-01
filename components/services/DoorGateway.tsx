"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

type DoorPhase = "door" | "opening" | "interior" | "lobby";

type DoorGatewayProps = {
  isRtl: boolean;
  children: (exitToDoor: () => void) => ReactNode;
};

/**
 * Door gateway for the services area.
 *
 * The door itself carries no visible text or label. It rests slightly
 * open (ajar). Clicking it swings the door open first (~1.2s, no sound),
 * then shows a blurred interior moment, and only then fades into the
 * light lobby view passed in as children.
 */
export default function DoorGateway({ isRtl, children }: DoorGatewayProps) {
  const [phase, setPhase] = useState<DoorPhase>("door");

  useEffect(() => {
    if (phase === "opening") {
      const timer = window.setTimeout(() => setPhase("interior"), 1250);
      return () => window.clearTimeout(timer);
    }
    if (phase === "interior") {
      const timer = window.setTimeout(() => setPhase("lobby"), 1500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [phase]);

  const exitToDoor = () => setPhase("door");
  const isOpen = phase === "opening" || phase === "interior" || phase === "lobby";

  return (
    <div className="w-full min-h-screen" dir={isRtl ? "rtl" : "ltr"}>
      <AnimatePresence mode="wait">
        {phase === "lobby" ? (
          <motion.div
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="w-full min-h-screen bg-[#faf7f1] text-stone-900"
          >
            {children(exitToDoor)}
          </motion.div>
        ) : (
          <motion.div
            key="door-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full min-h-screen bg-[#f4efe6] text-stone-900 flex flex-col"
          >
            <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20 grid gap-10 lg:grid-cols-2 lg:items-center flex-1">
              <div className="space-y-6">
                <h1 className="text-4xl sm:text-5xl font-bold leading-snug">
                  كل رحلة تبدأ بخطوة مناسبة.
                </h1>
                <p className="text-lg leading-loose text-stone-600">
                  افتح الباب للتعرف على فئات الخدمات، ثم اختر ما يناسب احتياجك.
                </p>
                <p className="text-sm text-stone-500">
                  {isRtl
                    ? "اضغط على الباب لتدخل."
                    : "Tap the door to step inside."}
                </p>
              </div>

              {/* The door: arched, ajar, no text or label on it. */}
              <div className="flex justify-center" style={{ perspective: 1200 }}>
                <motion.button
                  type="button"
                  aria-label={isRtl ? "افتح باب الخدمات" : "Open the services door"}
                  disabled={phase !== "door"}
                  onClick={() => setPhase("opening")}
                  whileHover={phase === "door" ? { scale: 1.015 } : undefined}
                  whileTap={phase === "door" ? { scale: 0.99 } : undefined}
                  className="relative block w-[280px] h-[480px] sm:w-[340px] sm:h-[560px] cursor-pointer rounded-t-[999px] border-[10px] border-[#e7ddcb] bg-[#efe6d3] shadow-[0_30px_80px_rgba(0,0,0,0.25)] overflow-hidden focus:outline-none focus-visible:ring-4 focus-visible:ring-stone-500/40"
                >
                  {/* Warm light coming through the ajar gap. */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-b from-amber-100 via-[#f7ead0] to-[#e8d9b8]"
                  />
                  {/* Door panel, hinged on the outer edge. */}
                  <motion.div
                    aria-hidden="true"
                    initial={false}
                    animate={{ rotateY: isOpen ? -76 : -12 }}
                    transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transformOrigin: "right center",
                      transformStyle: "preserve-3d",
                      backgroundImage:
                        "repeating-linear-gradient(to left, rgba(0,0,0,0.10) 0 2px, transparent 2px 64px), linear-gradient(160deg, #8a6a4f 0%, #6b4f38 45%, #543d2c 100%)",
                    }}
                    className="absolute inset-0 rounded-t-[999px] border border-black/20 shadow-[-18px_0_40px_rgba(0,0,0,0.35)]"
                  >
                    {/* Plank seams. */}
                    <div className="absolute inset-x-0 top-1/3 h-px bg-black/25" />
                    <div className="absolute inset-x-0 top-2/3 h-px bg-black/25" />
                    {/* Handle, on the edge opposite the hinge. No text. */}
                    <span className="absolute left-4 top-1/2 h-16 w-1.5 -translate-y-1/2 rounded-full bg-amber-100/80 shadow" />
                  </motion.div>
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Blurred interior moment between the door opening and the lobby. */}
      <AnimatePresence>
        {phase === "interior" && (
          <motion.div
            key="interior"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-white/40 px-6"
            style={{ backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)" }}
            aria-live="polite"
          >
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="text-center text-3xl sm:text-5xl font-bold leading-snug text-stone-900"
            >
              لكل احتياج باب مفتوح.
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
