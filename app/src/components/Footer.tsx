"use client";

import { useEffect, useState } from "react";
import { infoContentApi } from "@/lib/api";
import { policyTabs } from "@/lib/policy-content";
import Link from "next/link";
import Image from "next/image";
import {
  BookOpen,
  Copyright,
  House,
  MessageSquareWarning,
  HelpCircle,
  Info,
  Mail,
  MessageSquareHeart,
  Phone,
  Shield,
  X,
} from "lucide-react";
import AnimatedWaveFooter from "@/components/ui/animated-wave-footer";
import VerificationQr from "@/components/VerificationQr";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import styles from "./footer.module.css";

function getXProfileUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "#";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://x.com/${trimmed.replace(/^@/, "")}`;
}

export default function Footer() {
  const { language, t } = useLanguage();
  const { settings } = useSettings();
  const isAr = language === "ar";

  const [policyKeys, setPolicyKeys] = useState<string[]>([]);
  const showInfo = settings.sectionFlags.info === "open";

  useEffect(() => {
    if (!showInfo) return;
    let current = true;
    infoContentApi.getAll().then(({ data }) => {
      const sections = policyTabs(data.tabs, data.blocks, isAr).flatMap(tab => tab.sections);
      if (current) setPolicyKeys(sections.map(section => section.key));
    }).catch(() => {
      if (current) setPolicyKeys([]);
    });
    return () => { current = false; };
  }, [showInfo, isAr]);

  const platformLinks = [
    { label: t("footer.about_us"), href: "/#about", icon: Info },
    { label: isAr ? "العروض العقارية" : "Property listings", href: "/offers", icon: House },
    { label: t("footer.terms"), policy: "terms", href: "/info?tab=terms", icon: Shield },
    { label: isAr ? "سياسة الخصوصية والاستخدام" : "Privacy and usage", policy: "usage", href: "/info?tab=usage", icon: BookOpen },
    { label: isAr ? "سياسة الملكية الفكرية" : "Intellectual property policy", policy: "intellectual-property", href: "/info?tab=intellectual-property", icon: Copyright },
  ].filter(link => !link.policy || (showInfo && policyKeys.includes(link.policy)));

  const supportLinks = [
    { label: isAr ? "تقديم شكوى" : "Submit a complaint", href: "/complaints", icon: MessageSquareWarning },
    { label: t("footer.faq"), href: "/customerservice/faq", icon: HelpCircle },
    { label: t("footer.contact"), href: "/customerservice/contact", icon: Phone },
    { label: t("footer.share_opinion"), href: "/share-opinion", icon: MessageSquareHeart },
  ];

  return (
    <AnimatedWaveFooter
      id="contact"
      className={styles.footer}
      dir={isAr ? "rtl" : "ltr"}
    >
      <div className={styles.inner}>
        <div className={styles.grid}>
          {/* Brand & Verification */}
          <div className={styles.brandCol}>
            <Link
              href="/"
              className={styles.logoLink}
              aria-label={t("footer.logo_alt")}
            >
              <Image
                src={settings?.logoBlackUrl || "/icons/black.png"}
                alt={t("footer.logo_alt")}
                className={`${styles.logo} ${styles.lightLogo}`}
                width={120}
                height={120}
                unoptimized
              />
              <Image
                src={settings?.logoWhiteUrl || "/icons/white.png"}
                alt=""
                aria-hidden="true"
                className={`${styles.logo} ${styles.darkLogo}`}
                width={120}
                height={120}
                unoptimized
              />
            </Link>
            <div className={styles.qrWrap}>
              <VerificationQr />
            </div>
          </div>

          {/* Platform Links */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>{t("footer.about_platform")}</h3>
            <ul className={styles.linkList}>
              {platformLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link}>
                    <link.icon className={styles.linkIcon} aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Links */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>{t("footer.help_support")}</h3>
            <ul className={styles.linkList}>
              {supportLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link}>
                    <link.icon className={styles.linkIcon} aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div className={styles.col}>
            <h3 className={styles.colTitle}>{t("footer.contact")}</h3>
            <ul className={styles.linkList}>
              {settings?.contactEmail && (
                <li>
                  <a href={`mailto:${settings.contactEmail}`} className={styles.link}>
                    <Mail className={styles.linkIcon} aria-hidden="true" />
                    <span className={styles.breakAll}>{settings.contactEmail}</span>
                  </a>
                </li>
              )}
              {settings?.contactPhone && (
                <li>
                  <a
                    href={`tel:${settings.contactPhone}`}
                    className={styles.link}
                    dir="ltr"
                  >
                    <Phone className={styles.linkIcon} aria-hidden="true" />
                    <span>{settings.contactPhone}</span>
                  </a>
                </li>
              )}
              {settings?.contactTwitter && (
                <li>
                  <a
                    href={getXProfileUrl(settings.contactTwitter)}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.link}
                    dir="ltr"
                  >
                    <X className={styles.linkIcon} aria-hidden="true" />
                    <span>{settings.contactTwitter}</span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className={styles.bottomBar}>
          <p className={styles.copyright}>
            {t("footer.rights_platform", { year: 2026 })}
          </p>
          <p className={styles.madeWith}>{t("footer.made_with")}</p>
        </div>
      </div>
    </AnimatedWaveFooter>
  );
}
