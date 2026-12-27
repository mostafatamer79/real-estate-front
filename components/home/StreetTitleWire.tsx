"use client";

import styles from "./street-title-wire.module.css";

export interface StreetTitleWireProps {
  language: "ar" | "en";
  autoScrolling?: boolean;
  onScrollDown: () => void;
}

export default function StreetTitleWire({
  language,
  autoScrolling = false,
  onScrollDown,
}: StreetTitleWireProps) {
  const isAr = language === "ar";
  const title = isAr ? "الوساطة العقارية" : "Digital Brokerage";
  const scrollLabel = autoScrolling
    ? (isAr ? "التمرير تلقائي — إلى من نحن" : "Auto-scrolling — skip to About Us")
    : (isAr ? "الانتقال إلى من نحن" : "Go to About Us");

  return (
    <div className={styles.overlay}>
      <h1 className="sr-only">{title}</h1>
      <div className={styles.scrollWrap}>
        <button
          type="button"
          className={styles.scrollButton}
          aria-label={scrollLabel}
          onClick={onScrollDown}
          data-auto-scroll-control
        >
          <svg
            className={styles.scrollIcon}
            viewBox="0 0 24 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 5L12 11L18 5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M6 14L12 20L18 14"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
