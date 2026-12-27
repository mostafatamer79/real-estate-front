"use client";

import { Moon, Sun } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const { settings, toggleTheme } = useSettings();
  const { language } = useLanguage();
  const Icon = settings.isDark ? Sun : Moon;
  const label = language === "ar"
    ? (settings.isDark ? "الوضع الفاتح" : "الوضع الداكن")
    : (settings.isDark ? "Light mode" : "Dark mode");

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full ${className}`}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
