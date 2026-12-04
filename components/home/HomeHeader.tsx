"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import styles from "./home-header.module.css";

export interface HomeHeaderLink {
  label: string;
  href: string;
}

export interface HomeHeaderProps {
  language: "ar" | "en";
  links: Array<HomeHeaderLink>;
  accountHref: string;
  accountLabel: string;
  onToggleLanguage: () => void;
  onSupport: () => void;
}

export default function HomeHeader({
  language,
  links,
  accountHref,
  accountLabel,
  onToggleLanguage,
  onSupport,
}: HomeHeaderProps) {
  const isAr = language === "ar";
  const midLinkIndex = Math.ceil(links.length / 2);
  const startLinks = links.slice(0, midLinkIndex);
  const endLinks = links.slice(midLinkIndex);

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);
  const secondaryMenuId = useId();

  useEffect(() => {
    const updateScroll = () => {
      const nextScrolled = window.scrollY > 32;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
    };
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const target =
      (header.closest(".db-shell") as HTMLElement | null) ??
      header.parentElement;

    const measure = () => {
      if (!(target instanceof HTMLElement)) return;
      const height = header.getBoundingClientRect().height;
      target.style.setProperty("--db-header-height", `${height}px`);
    };

    measure();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(header);
    }
    window.addEventListener("resize", measure, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const header = headerRef.current;
      if (!header) return;
      if (event.target instanceof Node && !header.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <header
      ref={headerRef}
      className={styles.header}
      dir={isAr ? "rtl" : "ltr"}
      data-scrolled={scrolled ? "true" : "false"}
    >
      <nav
        className={styles.nav}
        dir={isAr ? "rtl" : "ltr"}
        aria-label={isAr ? "التنقل الرئيسي" : "Main navigation"}
      >
        <div className={styles.navGroupStart}>
          {startLinks.map((item) => (
            <Link
              key={`${item.href}-${item.label}`}
              href={item.href}
              className={styles.navLink}
              onClick={closeMenu}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <a
          href="#portal"
          className={styles.brandLink}
          aria-label={
            isAr ? "الوساطة الرقمية — الرئيسية" : "Digital Brokerage — Home"
          }
          onClick={() => {
            closeMenu();
            if (window.location.hash === "#portal") {
              const reduced = window.matchMedia(
                "(prefers-reduced-motion: reduce)",
              ).matches;
              window.scrollTo({
                top: 0,
                behavior: reduced ? "auto" : "smooth",
              });
            }
          }}
        >
          <svg
            className={styles.brandSvg}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <path d="M12 56V22L22 15V56H12Z" fill="currentColor" />
            <path d="M26 56V12L36 5V56H26Z" fill="currentColor" />
            <path d="M40 56V19L50 26V56H40Z" fill="currentColor" />
            <path
              d="M36 5L54 18V56"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>

        <div className={styles.navGroupEnd}>
          <div className={styles.navLinksPair}>
            {endLinks.map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className={styles.navLink}
                onClick={closeMenu}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className={styles.navUtility}>
            <Link
              href={accountHref}
              className={styles.accountLink}
              onClick={closeMenu}
            >
              {accountLabel}
            </Link>
            <button
              type="button"
              className={styles.langButton}
              onClick={() => {
                closeMenu();
                onToggleLanguage();
              }}
              aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
            >
              {isAr ? "EN" : "عربي"}
            </button>
            <button
              ref={menuToggleRef}
              type="button"
              className={styles.menuButton}
              aria-expanded={menuOpen}
              aria-controls={secondaryMenuId}
              aria-label={
                isAr
                  ? menuOpen
                    ? "إغلاق القائمة"
                    : "القائمة"
                  : menuOpen
                    ? "Close menu"
                    : "Menu"
              }
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <svg
                className={styles.menuIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {menuOpen ? (
                  <>
                    <path d="M18 6L6 18" />
                    <path d="M6 6L18 18" />
                  </>
                ) : (
                  <>
                    <path d="M4 7H20" />
                    <path d="M4 12H20" />
                    <path d="M4 17H20" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>
      </nav>

      <div
        id={secondaryMenuId}
        className={styles.secondaryMenu}
        hidden={!menuOpen}
        role="region"
        aria-label={isAr ? "روابط إضافية" : "Secondary navigation"}
      >
        {menuOpen && (
          <>
            <a
              href="#about"
              className={styles.secondaryLink}
              onClick={closeMenu}
            >
              {isAr ? "من نحن" : "About Us"}
            </a>
            <a
              href="#feedback"
              className={styles.secondaryLink}
              onClick={closeMenu}
            >
              {isAr ? "شاركنا رأيك" : "Share Feedback"}
            </a>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                closeMenu();
                menuToggleRef.current?.focus();
                onSupport();
              }}
            >
              {isAr ? "خدمة العملاء" : "Customer Service"}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
