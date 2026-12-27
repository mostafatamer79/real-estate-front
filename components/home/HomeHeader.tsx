"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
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
}

export default function HomeHeader({
  language,
  links,
  accountHref,
  accountLabel,
  onToggleLanguage,
}: HomeHeaderProps) {
  const isAr = language === "ar";
  const { settings, toggleTheme } = useSettings();
  const midLinkIndex = Math.ceil(links.length / 2);
  const startLinks = links.slice(0, midLinkIndex);
  const endLinks = links.slice(midLinkIndex);

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);
  const secondaryMenuId = useId();

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const target =
      (header.closest(".db-shell") as HTMLElement | null) ??
      header.parentElement;

    const portal = document.getElementById("portal");
    const updateScroll = () => {
      if (!portal) return;
      setScrolled(portal.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom + 1);
    };

    const measure = () => {
      if (!(target instanceof HTMLElement)) return;
      const height = header.getBoundingClientRect().height;
      target.style.setProperty("--db-header-height", `${height}px`);
      updateScroll();
    };

    measure();
    window.addEventListener("scroll", updateScroll, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(header);
      if (portal) observer.observe(portal);
    }
    window.addEventListener("resize", measure, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", updateScroll);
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

  const handleLink = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    closeMenu();
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (href === "#about") {
      const section = document.getElementById(href.slice(1));
      if (!section) return;
      event.preventDefault();
      if (window.location.hash !== href) window.history.pushState(null, "", href);
      requestAnimationFrame(() => {
        section.focus({ preventScroll: true });
        section.scrollIntoView({ behavior: "instant", block: "start" });
      });
    }
  };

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
              onClick={event => handleLink(event, item.href)}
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
                onClick={event => handleLink(event, item.href)}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className={styles.navUtility}>
            <button type="button" className={styles.langButton} onClick={toggleTheme} aria-label={isAr ? (settings.isDark ? "الوضع الفاتح" : "الوضع الداكن") : (settings.isDark ? "Light mode" : "Dark mode")}>
              {settings.isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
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
          <div className={styles.mobileLinks}>
            {links.map((item) => (
              <Link key={item.href} href={item.href} className={styles.secondaryLink} onClick={event => handleLink(event, item.href)}>
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
