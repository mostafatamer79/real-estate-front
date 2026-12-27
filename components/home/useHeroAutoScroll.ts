"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { computeAutoScrollPosition } from "./noche-motion";

export function useHeroAutoScroll(trackRef: RefObject<HTMLElement | null>, ready: boolean) {
  const [autoScrolling, setAutoScrolling] = useState(false);
  const active = useRef(false);
  const interrupted = useRef(false);
  const frame = useRef(0);

  const stop = useCallback(() => {
    interrupted.current = true;
    active.current = false;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setAutoScrolling(false);
  }, []);

  const start = useCallback((fast = false) => {
    const track = trackRef.current;
    if (!track || document.hidden) return;
    const startTop = window.scrollY;
    const trackTop = startTop + track.getBoundingClientRect().top;
    const headerHeight = Number.parseFloat(getComputedStyle(track).getPropertyValue("--db-header-height")) || 0;
    const stageHeight = track.querySelector<HTMLElement>("[data-hero-stage]")?.offsetHeight || window.innerHeight;
    const sceneEnd = trackTop + track.offsetHeight - stageHeight;
    const about = document.getElementById("about");
    const endTop = (about ? startTop + about.getBoundingClientRect().top : trackTop + track.offsetHeight) - headerHeight;
    if (startTop >= endTop - 1) return;

    cancelAnimationFrame(frame.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.scrollTo({ top: endTop, behavior: "instant" as ScrollBehavior });
      return;
    }

    active.current = true;
    setAutoScrolling(true);
    const sceneTarget = Math.max(startTop, sceneEnd);
    const sceneDuration = fast ? 0 : 14000 * Math.min(1, Math.max(0, sceneEnd - startTop) / Math.max(1, sceneEnd - trackTop));
    const exitDuration = 650;
    const startedAt = performance.now();
    const tick = (now: number) => {
      if (!active.current) return;
      const elapsed = now - startedAt;
      const top = fast
        ? computeAutoScrollPosition(startTop, endTop, elapsed, exitDuration)
        : elapsed < sceneDuration
          ? computeAutoScrollPosition(startTop, sceneTarget, elapsed, sceneDuration)
          : computeAutoScrollPosition(sceneTarget, endTop, elapsed - sceneDuration, exitDuration);
      window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
      if (elapsed >= sceneDuration + exitDuration) {
        active.current = false;
        frame.current = 0;
        setAutoScrolling(false);
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [trackRef]);

  useEffect(() => {
    const onInput = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-auto-scroll-control]")) return;
      if (event instanceof KeyboardEvent && !["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Enter", " ", "Tab", "Escape"].includes(event.key)) return;
      stop();
    };
    const onAboutClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href="#about"], a[href="/#about"]')) stop();
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    const onMotionChange = (event: MediaQueryListEvent) => { if (event.matches) stop(); };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    window.addEventListener("wheel", onInput, { passive: true });
    window.addEventListener("touchstart", onInput, { passive: true });
    window.addEventListener("pointerdown", onInput, { passive: true });
    window.addEventListener("keydown", onInput);
    window.addEventListener("click", onAboutClick, true);
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", onMotionChange);
    return () => {
      active.current = false;
      cancelAnimationFrame(frame.current);
      window.removeEventListener("wheel", onInput);
      window.removeEventListener("touchstart", onInput);
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("click", onAboutClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, [stop]);

  useEffect(() => {
    if (!ready || interrupted.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.location.hash && !["#portal", "#main"].includes(window.location.hash)) return;
    const startFrame = requestAnimationFrame(() => {
      frame.current = 0;
      if (!interrupted.current) start();
    });
    frame.current = startFrame;
    return () => cancelAnimationFrame(startFrame);
  }, [ready, start]);

  const skipToAbout = useCallback(() => start(true), [start]);
  return { autoScrolling, skipToAbout };
}
