import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import styles from "./sign-in.module.css";

const defaultLogo = "/icons/black.png";

export default function AuthFrame({ children }: { children: React.ReactNode }) {
  const { direction, t } = useLanguage();
  const { settings } = useSettings();
  const logo = settings.logoBlackUrl || defaultLogo;

  return (
    <div className={styles.loginOverlay} dir={direction}>
      <div className={styles.frameStage}>
        <Image
          src={logo}
          alt={t("project.name")}
          width={160}
          height={104}
          unoptimized={logo !== defaultLogo}
          priority
          className={logo === defaultLogo ? styles.defaultLogo : styles.logo}
        />
        {children}
      </div>
    </div>
  );
}
