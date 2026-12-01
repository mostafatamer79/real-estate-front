"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const AUTH_BACKGROUND_EXCLUDED_PATHS = [
  "/login",
  "/verify-otp",
  "/complete-profile",
  "/nafath-login",
];

/**
 * Fixed platform-wide black-and-white heritage-to-towers architectural backdrop.
 * Suppressed on authentication and profile-registration screens so they
 * preserve their own dedicated artwork without an overlaid background.
 */
export default function PlatformBackground() {
  const pathname = usePathname();
  const backgroundRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const boundary = document.getElementById("about");
      const top = boundary ? Math.max(0, Math.min(innerHeight, boundary.getBoundingClientRect().top)) : innerHeight;
      backgroundRef.current?.style.setProperty("--home-background-top", `${top}px`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    // The homepage mounts its content after the optional architectural intro.
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);
  const isExcluded = AUTH_BACKGROUND_EXCLUDED_PATHS.some(
    (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
  );

  if (isExcluded) {
    return null;
  }

  return (
    <div
      ref={backgroundRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden select-none${pathname === "/" ? " platform-background--home" : ""}`}
    >
      <div
        className="platform-fixed-bg-img absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-500"
        style={{
          backgroundImage: "url('/artworks/banan/saudi-heritage-lineart.webp')",
        }}
      />
    </div>
  );
}
