"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Building2, ClipboardList, Search, BriefcaseBusiness, Workflow } from "lucide-react";
import styles from "./how-it-works.module.css";

interface HowItWorksStep {
  id: string;
  num: string;
  title: string;
  short: string;
  description: string;
}

interface HowItWorksProps {
  isAr: boolean;
  steps: HowItWorksStep[];
}

const STEP_ICONS = {
  offers: Search,
  services: BriefcaseBusiness,
  internal: Building2,
  requests: ClipboardList,
};

export default function HowItWorks({ isAr, steps }: HowItWorksProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let inView = false;
    const updatePlayback = () => setRunning(inView && !document.hidden);
    document.addEventListener("visibilitychange", updatePlayback);
    let observer: IntersectionObserver | undefined;
    let fallbackFrame = 0;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        updatePlayback();
      }, { threshold: 0 });
      observer.observe(section);
    } else {
      inView = true;
      fallbackFrame = requestAnimationFrame(updatePlayback);
    }
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(fallbackFrame);
      document.removeEventListener("visibilitychange", updatePlayback);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="platform"
      className={`db-section ${styles.section}`}
      dir={isAr ? "rtl" : "ltr"}
      aria-labelledby="how-it-works-title"
      data-running={running}
    >
      <div className={styles.heading}>
        <span className={styles.eyebrow}>
          <Workflow size={17} aria-hidden="true" />
          {isAr ? "كيف تعمل المنصة" : "How it works"}
        </span>
        <h2 id="how-it-works-title">
          {isAr ? "رحلتك العقارية تبدأ من مكان واحد." : "Your real estate journey starts in one place."}
        </h2>
        <p>
          {isAr
            ? "مسار واضح لاستكشاف العقارات وطلب الخدمات وتنظيم أعمالك ومتابعة كل خطوة."
            : "A clear path to explore properties, request services, organize your work, and follow every step."}
        </p>
      </div>

      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[step.id as keyof typeof STEP_ICONS] ?? ClipboardList;
          return (
            <li key={step.id} className={styles.step} style={{ "--step-index": index } as CSSProperties}>
              <div className={styles.iconCircle} aria-hidden="true">
                <Icon className={styles.icon} strokeWidth={1.55} />
                <span className={styles.number}>{step.num}</span>
              </div>
              {index < steps.length - 1 && (
                <svg className={styles.connector} viewBox="0 0 200 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <g className={styles.horizontalPath}>
                    <path className={styles.rail} d="M2 32 C58 2 142 62 198 32" />
                    <path className={styles.track} d="M2 32 C58 2 142 62 198 32" />
                    <path className={styles.glow} pathLength="100" d="M2 32 C58 2 142 62 198 32" />
                    <path className={styles.trail} pathLength="100" d="M2 32 C58 2 142 62 198 32" />
                    <path className={styles.spark} pathLength="100" d="M2 32 C58 2 142 62 198 32" />
                  </g>
                  <g className={styles.verticalPath}>
                    <path className={styles.rail} d="M100 2 C15 18 185 46 100 62" />
                    <path className={styles.track} d="M100 2 C15 18 185 46 100 62" />
                    <path className={styles.glow} pathLength="100" d="M100 2 C15 18 185 46 100 62" />
                    <path className={styles.trail} pathLength="100" d="M100 2 C15 18 185 46 100 62" />
                    <path className={styles.spark} pathLength="100" d="M100 2 C15 18 185 46 100 62" />
                  </g>
                </svg>
              )}
              <div className={styles.copy}>
                <h3>{step.title}</h3>
                <p className={styles.short}>{step.short}</p>
                <p className={styles.description}>{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
