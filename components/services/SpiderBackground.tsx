import styles from "./spider-background.module.css";

export default function SpiderBackground() {
  return <div className={styles.background} aria-hidden="true" data-spider-background>
    <span className={styles.grid} />
    <span className={styles.glow} />
    <span className={`${styles.glow} ${styles.secondGlow}`} />
  </div>;
}
