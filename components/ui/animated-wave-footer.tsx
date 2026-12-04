import type { ComponentPropsWithoutRef } from "react";
import styles from "./animated-wave-footer.module.css";

// Wave artwork adapted from the AnimatedWaveFooter reference supplied by the user.
export default function AnimatedWaveFooter({
  children,
  className = "",
  ...props
}: ComponentPropsWithoutRef<"footer">) {
  return (
    <footer {...props} className={`${styles.footer} ${className}`}>
      <div className={styles.waves} aria-hidden="true">
        {[0, 1].map((layer) => (
          <div key={layer} className={styles.track}>
            {[0, 1].map((tile) => (
              <svg key={tile} viewBox="0 0 1800 500" preserveAspectRatio="none" focusable="false">
                <path d={layer === 0
                  ? "M0 250C200 150 400 50 600 100C800 150 1000 350 1200 300C1400 250 1600 150 1800 250V500H0Z"
                  : "M0 250C200 200 400 100 600 150C800 200 1000 350 1200 300C1400 250 1600 200 1800 250V500H0Z"}
                  fill="currentColor" />
              </svg>
            ))}
          </div>
        ))}
      </div>
      {children}
    </footer>
  );
}
