"use client";

import { usePathname } from "next/navigation";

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
  const isExcluded = AUTH_BACKGROUND_EXCLUDED_PATHS.some(
    (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
  );

  if (isExcluded) {
    return null;
  }

  return (
    <div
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
