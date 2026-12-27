"use client";

import { useLinkStatus } from "next/link";
import { Headset, Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function CustomerServiceLinkLabel() {
  const { pending } = useLinkStatus();
  const { language, t } = useLanguage();
  return (
    <>
      {pending ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <Headset size={18} aria-hidden="true" />}
      <span aria-live="polite">
        {pending
          ? (language === "ar" ? "جارٍ فتح خدمة العملاء…" : "Opening customer service…")
          : t("header.customerService")}
      </span>
    </>
  );
}
