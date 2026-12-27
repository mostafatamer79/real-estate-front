"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import styles from "./platform-offer-showcase.module.css";

interface PlatformOffering {
  num: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

const SCREENSHOTS = ["management", "map", "services", "offers"] as const;

export default function PlatformOfferShowcase({ items }: { items: readonly PlatformOffering[] }) {
  const { language } = useLanguage();
  const { settings } = useSettings();
  const [activeIndex, setActiveIndex] = useState(0);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const reducedMotion = useReducedMotion();
  const playing = inView && !hovered && !focused && !reducedMotion;

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setInView(false);
      else if (rootRef.current) {
        const box = rootRef.current.getBoundingClientRect();
        setInView(box.top < window.innerHeight && box.bottom > 0);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const selectStep = (index: number) => {
    setActiveIndex(index);
    setCycle(value => value + 1);
  };
  const isAr = language === "ar";
  // Match the section’s intentionally opposite theme, including its screenshots.
  const theme = settings.isDark ? "light" : "dark";
  const active = items[activeIndex];

  if (!active) return null;

  return (
    <div
      ref={rootRef}
      className={styles.showcase}
      data-theme={theme}
      data-playing={playing}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className={styles.preview}>
        {items.map((item, index) => (
          // Screenshots are already optimized WebP assets; retain their captured aspect ratio.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.num}
            className={`${styles.screenshot} ${activeIndex === index ? styles.visible : ""}`}
            src={`/artworks/platform-offers/${SCREENSHOTS[index]}-${language}-${theme}.webp`}
            srcSet={`/artworks/platform-offers/${SCREENSHOTS[index]}-${language}-${theme}.webp 3840w, /artworks/platform-offers/${SCREENSHOTS[index]}-${language}-${theme}-8k.webp 7680w`}
            sizes="(max-width: 800px) 90vw, 44vw"
            width={3840}
            height={2880}
            alt={activeIndex === index ? (isAr ? `معاينة ${item.titleAr} على منصة الوساطة الرقمية` : `${item.titleEn} on Digital Brokerage`) : ""}
            aria-hidden={activeIndex !== index}
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
      <div className={styles.steps} dir={isAr ? "rtl" : "ltr"}>
        {items.map((item, index) => {
          const selected = activeIndex === index;
          return (
            <div key={item.num} className={`${styles.step} ${selected ? styles.active : ""}`}>
              <h3 className={styles.heading}>
                <button
                  type="button"
                  className={styles.trigger}
                  id={`${id}-trigger-${index}`}
                  aria-expanded={selected}
                  aria-controls={`${id}-panel-${index}`}
                  onClick={() => selectStep(index)}
                >
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                  <span>{isAr ? item.titleAr : item.titleEn}</span>
                </button>
              </h3>
              <div
                id={`${id}-panel-${index}`}
                role="region"
                aria-labelledby={`${id}-trigger-${index}`}
                aria-hidden={!selected}
                className={styles.description}
              >
                <div className={styles.descriptionInner}><p>{isAr ? item.descriptionAr : item.descriptionEn}</p></div>
              </div>
              {selected && (
                <span className={styles.progressTrack} aria-hidden="true">
                  <span
                    key={`${index}-${cycle}`}
                    className={styles.progress}
                    onAnimationEnd={() => {
                      if (playing) selectStep((index + 1) % items.length);
                    }}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className={styles.mobileSummary} aria-live="polite">
        {isAr ? active.descriptionAr : active.descriptionEn}
      </p>
    </div>
  );
}
