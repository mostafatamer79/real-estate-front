"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import SpiderBackground from "./SpiderBackground";
import { useLanguage } from "@/context/LanguageContext";
import styles from "./service-types-spider.module.css";

interface ServiceTypeBranch {
  key: string;
  label: string;
  href: string;
  soon: boolean;
}

export default function ServiceTypesSpider({ categoryId, title, icon: Icon, branches, adminPreview = false }: {
  categoryId: string;
  title: string;
  icon: LucideIcon;
  branches: ServiceTypeBranch[];
  adminPreview?: boolean;
}) {
  const { language } = useLanguage();
  const ar = language === "ar";
  const reduced = useReducedMotion();
  const rows = Math.max(1, Math.ceil(branches.length / 2));
  const nodes = branches.map((branch, index) => ({
    ...branch,
    x: (index % 2 === 0) === ar ? 70 : 30,
    y: (Math.floor(index / 2) + 0.5) * 100 / rows,
  }));

  return <div className={styles.spider} role="group" aria-label={ar ? `أنواع ${title}` : `${title} service types`} style={{ "--type-rows": rows } as CSSProperties}>
    <SpiderBackground />
    <svg className={styles.connections} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {nodes.map(({ key, x, y }) => {
        // Bend inside the central gutter so long branches clear the other buttons.
        const bend = x > 50 ? 62 : 38;
        return <path key={key} d={`M 50 50 C ${bend} 50 ${bend} ${y} ${x} ${y}`}
          fill="none" pathLength="1" vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
    <motion.div className={styles.hub} layoutId={`service-hub-${categoryId}`} style={{ borderRadius: 999 }}
      transition={{ layout: { duration: reduced ? 0 : .35, ease: [.22, 1, .36, 1] } }}>
      <Icon aria-hidden="true" />
      <strong>{title}</strong>
      <span>{ar ? "اختر نوع الخدمة" : "Choose a service type"}</span>
    </motion.div>
    {nodes.map((node, index) => <div key={node.key} className={styles.nodeSlot} style={{
      gridColumn: index % 2 === 0 ? 1 : 3,
      gridRow: Math.floor(index / 2) + 1,
    }}>
      {node.soon && !adminPreview ? <span className={`${styles.node} ${styles.soon}`} aria-disabled="true"><span>{node.label}</span><small>{ar ? "قريبًا" : "Soon"}</small></span>
        : <Link className={styles.node} href={node.href}><span>{node.label}</span>{node.soon && <small>{ar ? "قريبًا — معاينة الإدارة" : "Soon — admin preview"}</small>}</Link>}
    </div>)}
  </div>;
}
