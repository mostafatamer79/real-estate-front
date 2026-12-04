"use client";

import Link from "next/link";
import Image from "next/image";
import {
  BookOpen,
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

  const platformLinks = [
    { label: t("footer.about_us"), href: "/about", icon: Info },
    { label: t("footer.terms"), href: "/info?tab=terms", icon: Shield },
    { label: t("footer.usage"), href: "/info?tab=usage", icon: BookOpen },
  ];

  const supportLinks = [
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
