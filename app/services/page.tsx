"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { directoryItems } from "@/lib/service-directory";
import ServicePanorama from "@/components/services/ServicePanorama";
import {
  ArrowLeft, ArrowRight, Hammer, Loader2, Megaphone, MoreHorizontal, Scale, ShoppingBag, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import ComingSoonOverlay from "@/components/ComingSoonOverlay";
import { motion } from "motion/react";
import ServiceTypesSpider from "@/components/services/ServiceTypesSpider";
import { SpiderScene, SpiderTransition } from "@/components/services/SpiderTransition";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { useAuth } from "@/hooks/useAuth";
import { useSectionGuard } from "@/hooks/useSectionGuard";
import { requestTrackingHref } from "@/lib/auth-navigation";
import styles from "./services-redesign.module.css";

const baseCategories = [
  { id: "postPurchase", icon: ShoppingBag },
  { id: "legal", icon: Scale },
  { id: "construction", icon: Hammer },
  { id: "marketing", icon: Megaphone },
  { id: "other", icon: MoreHorizontal },
];

export default function Services() {
  return <Suspense fallback={<Loader2 className="animate-spin motion-reduce:animate-none" />}><ServiceDirectory /></Suspense>;
}

function ServiceDirectory() {
  const params = useSearchParams();
  const { t, language } = useLanguage();
  const ar = language === "ar";
  const { isOpen, message, isAdmin } = useSectionGuard("services");
  const { settings, isLoading } = useSettings();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectCategory = (id: string | null) => {
    setSelectedId(id);
    requestAnimationFrame(() => {
      const target = document.getElementById(id ? "category-back" : `category-${selectedId}`);
      target?.focus({ preventScroll: true });
      if (id) window.scrollTo({ top: 0 });
      else target?.scrollIntoView({ block: "nearest" });
    });
  };
  const Forward = ar ? ArrowLeft : ArrowRight;
  const Back = ar ? ArrowRight : ArrowLeft;

  const categories = [
    ...baseCategories.map(category => ({
      ...category,
      title: t(`services.${category.id}`),
      description: t(`services.${category.id}.description`),
      status: settings.moduleFlags[`services_${category.id}`],
    })),
    ...settings.customCategories.map(category => ({
      ...category,
      icon: Sparkles,
      status: category.status === "soon" || category.status === "disabled"
        ? category.status : settings.moduleFlags[`services_${category.id}`],
    })),
  ].filter(category => category.status !== "disabled")
    .map(category => ({ ...category, services: directoryItems(category, settings, ar, isAdmin) }));
  const selected = categories.find(category => category.id === selectedId);

  const selectedBranches = selected?.services ?? [];

  if (isLoading || isAuthLoading) {
    return <section className={styles.page} dir={ar ? "rtl" : "ltr"}>
      <div className={styles.shell}>
        <p className={styles.loading} role="status"><Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          {ar ? "جارٍ تحميل الخدمات…" : "Loading services…"}</p>
      </div>
    </section>;
  }

  if (!isOpen) {
    return <ComingSoonOverlay sectionName={t("footer.services")} message={message} isAdmin={isAdmin} />;
  }

  if (params.get("view") !== "cards" && categories.length) {
    return <ServicePanorama categories={categories} ar={ar} admin={isAdmin}
      requestsHref={requestTrackingHref(user)} requestsLabel={t("services.myRequests")} />;
  }

  return (
    <section className={styles.page} dir={ar ? "rtl" : "ltr"} aria-labelledby="services-page-title">
      <div className={styles.shell}>
        {selected ? (
          <Button id="category-back" variant="outline" className={styles.back} onClick={() => selectCategory(null)}>
            <Back aria-hidden="true" />{ar ? "العودة إلى الخدمات" : "Back to services"}
          </Button>
        ) : (
          <Button asChild variant="ghost" className={styles.back}>
            <Link href="/details"><Back aria-hidden="true" />{t("common.back")}</Link>
          </Button>
        )}
        <div className={styles.hero}>
          <div className={styles.intro}>
            <h1 id="services-page-title" aria-live="polite">{selected?.title ?? t("services.title")}</h1>
            <p>{selected ? selected.description : t("services.intro")}</p>
            <nav className={styles.links} aria-label={t("services.linksLabel")}>
              {categories.length > 0 && <Button asChild variant="outline" className={styles.action}>
                <Link href="/services">{ar ? "العرض البانورامي" : "Panorama"}</Link>
              </Button>}
              <Button asChild variant="outline" className={styles.action}>
                <Link href={requestTrackingHref(user)} aria-label={t("services.myRequestsAria")}>
                  {t("services.myRequests")}
                </Link>
              </Button>
            </nav>
          </div>
          <SpiderTransition className={styles.networkWorkspace}>
            {!selected ? (
              <SpiderScene key="services">
                <div className={styles.cards}>
                  {categories.map(({ id, title, description, icon: Icon, status }) => (
                    <button key={id} id={`category-${id}`} type="button"
                      className={styles.card} onClick={() => selectCategory(id)}>
                      <motion.span className={styles.categoryIcon} layoutId={`service-hub-${id}`}>
                        <Icon aria-hidden="true" />
                      </motion.span>
                      <strong>{title}</strong>
                      {status === "soon" && <small>{ar ? "قريبًا" : "Soon"}</small>}
                      <Forward className={styles.forward} aria-hidden="true" />
                      {description && <span className={styles.summary}>{description}</span>}
                    </button>
                  ))}
                </div>
                {!categories.length && <p role="status">{ar ? "لا توجد أقسام متاحة حاليًا." : "No categories are currently available."}</p>}
              </SpiderScene>
            ) : (
              <SpiderScene key={`types-${selected.id}`}>
                {selected.status === "soon" && <p className={styles.soon} role="status">{ar ? "هذا القسم سيتوفر قريبًا. يمكنك استعراض أنواع الخدمات أدناه." : "This category is coming soon. You can browse its service types below."}</p>}
                {selectedBranches.length > 0 ? (
                  <ServiceTypesSpider categoryId={selected.id} key={selected.id} title={selected.title} icon={selected.icon} branches={selectedBranches} adminPreview={isAdmin} />
                ) : (
                  <p className={styles.branchesEmpty} role="status">
                    {ar ? "لا توجد خدمات فرعية متاحة في هذا القسم حاليًا." : "No branch services are currently available in this category."}
                  </p>
                )}
              </SpiderScene>
            )}
          </SpiderTransition>
        </div>
      </div>
    </section>
  );
}
