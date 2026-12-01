"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ShoppingBag, Scale, Hammer, Megaphone, MoreHorizontal, ArrowLeft, ChevronRight, Sparkles
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { motion } from "framer-motion";
import { useSectionGuard } from "@/hooks/useSectionGuard";
import ComingSoonOverlay from "@/components/ComingSoonOverlay";
import DoorGateway from "@/components/services/DoorGateway";
import { useSettings } from "@/context/SettingsContext";
import { useAuth } from "@/hooks/useAuth";
import { SERVICE_CATALOG } from "@/lib/service-catalog";

const baseServiceCards = [
  { id: "postPurchase", icon: ShoppingBag, index: "01", span: "md:col-span-2 lg:col-span-3", title: SERVICE_CATALOG.postPurchase.title, description: SERVICE_CATALOG.postPurchase.description, custom: false },
  { id: "legal", icon: Scale, index: "02", span: "md:col-span-2 lg:col-span-3", title: SERVICE_CATALOG.legal.title, description: SERVICE_CATALOG.legal.description, custom: false },
  { id: "construction", icon: Hammer, index: "03", span: "md:col-span-2 lg:col-span-2", title: SERVICE_CATALOG.construction.title, description: SERVICE_CATALOG.construction.description, custom: false },
  { id: "marketing", icon: Megaphone, index: "04", span: "md:col-span-2 lg:col-span-2", title: SERVICE_CATALOG.marketing.title, description: SERVICE_CATALOG.marketing.description, custom: false },
  { id: "other", icon: MoreHorizontal, index: "05", span: "md:col-span-4 lg:col-span-2", title: SERVICE_CATALOG.other.title, description: SERVICE_CATALOG.other.description, custom: false },
];

export default function Services() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isRtl = language === "ar";
  const { isOpen, message, isAdmin } = useSectionGuard('services');
  const { settings } = useSettings();
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState("postPurchase");

  const serviceCards = [
    ...baseServiceCards,
    ...(settings.customCategories || []).map((category, index) => ({
      id: category.id,
      icon: Sparkles,
      index: category.index || String(baseServiceCards.length + index + 1).padStart(2, "0"),
      span: "md:col-span-2 lg:col-span-2",
      title: category.title,
      description: category.description,
      custom: true,
    })),
  ];

  const statusOf = (id: string): 'enabled' | 'soon' | 'disabled' => {
    const categoryStatus = settings.customCategories.find((category) => category.id === id)?.status;
    if (categoryStatus === 'soon' || categoryStatus === 'disabled') return categoryStatus;
    const key = `services_${id}`;
    const v = (settings.moduleFlags as any)?.[key];
    if (v === 'soon' || v === 'disabled') return v;
    return 'enabled';
  };
  const msgOf = (id: string) => (settings.moduleMessages as any)?.[`services_${id}`] || '';

  const visibleCards = serviceCards.filter((card) => statusOf(card.id) !== 'disabled');
  const selectedCard = visibleCards.find((card) => card.id === selectedId) || visibleCards[0];

  const startService = (card: (typeof serviceCards)[number]) => {
    router.push(card.id === "legal" ? "/services/legal" : `/services/form?type=${encodeURIComponent(card.id)}`);
  };

  if (!isOpen) {
    return <ComingSoonOverlay sectionName={t('footer.services') || 'الخدمات'} message={message} isAdmin={isAdmin} />;
  }

  return (
    <div dir={isRtl ? "rtl" : "ltr"}>
      <DoorGateway isRtl={isRtl}>
        {(exitToDoor) => (
          <section className="w-full min-h-screen flex flex-col overflow-x-hidden relative">
            {/* Header row */}
            <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-0">
              <motion.button
                initial={{ opacity: 0, x: isRtl ? 10 : -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4 }}
                onClick={() => router.push("/details")}
                className="group flex items-center gap-2 text-stone-500 hover:text-stone-800 transition-colors text-sm font-medium mb-4 sm:mb-8"
              >
                <div className="w-8 h-8 rounded-full bg-stone-900/5 border border-stone-900/10 group-hover:bg-stone-900/10 flex items-center justify-center transition-all duration-200">
                  <ArrowLeft className={`w-4 h-4 ${isRtl ? "rotate-180" : ""}`} />
                </div>
                {t("common.back")}
              </motion.button>

              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-6 sm:mb-8">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-900/5 border border-stone-900/10 mb-3 flex-row-reverse">
                  <span className="w-1.5 h-1.5 rounded-full bg-stone-500 animate-pulse" />
                  <p className="text-[10px] sm:text-xs font-medium text-stone-600 uppercase">
                    {t("services.platformServices") || "خدمات المنصة"}
                  </p>
                </div>
                <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold leading-tight text-stone-900 mb-3">
                  {t("services.title") || "خدماتنا"}
                </h1>
                <p className="text-stone-600 text-sm sm:text-base w-full sm:max-w-lg leading-relaxed">
                  نقدم مجموعة متكاملة من الخدمات العقارية لتسهيل رحلتك في السوق.
                </p>
              </motion.div>

              <div className="h-px w-full bg-gradient-to-r from-stone-900/10 via-stone-900/5 to-transparent mb-6 sm:mb-8" />
            </div>

            {/* Lobby: categories + selected-service panel */}
            <motion.main
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}
              className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 md:px-10 pb-12 grid gap-4 lg:grid-cols-[1fr_380px] items-start"
            >
              {/* Category list */}
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleCards.map((card) => {
                  const Icon = card.icon;
                  const status = statusOf(card.id);
                  const isSoon = status === 'soon';
                  const isSelected = selectedCard?.id === card.id;
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      variants={{
                        hidden: { opacity: 0, y: 16, scale: 0.97 },
                        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
                      }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setSelectedId(card.id)}
                      aria-pressed={isSelected}
                      className={`group relative text-right rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[110px] sm:min-h-[150px] overflow-hidden transition-all duration-300 text-left ${isRtl ? "text-right" : "text-left"} ${
                        isSelected
                          ? 'bg-stone-900 text-white border border-stone-900 shadow-lg'
                          : 'bg-white text-stone-900 border border-stone-900/10 hover:border-stone-900/30 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start justify-between w-full relative z-10">
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all duration-300 ${isSelected ? 'bg-white/10 border-white/20' : 'bg-stone-900/5 border-stone-900/10'}`}>
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-stone-500'}`} />
                        </div>
                        <span className={`text-[10px] font-black tracking-widest font-mono ${isSelected ? 'text-white/40' : 'text-stone-400'}`}>
                          {card.index}
                        </span>
                      </div>
                      <div className="mt-2 sm:mt-auto pt-2 sm:pt-4 relative z-10 w-full flex flex-row items-center sm:items-end justify-between gap-2">
                        <h3 className="text-base sm:text-lg font-bold leading-tight">
                          {card.custom ? card.title : t(`services.${card.id}`)}
                        </h3>
                        {isSoon ? (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest bg-stone-900 text-white border border-stone-900 shrink-0">
                            {t("common.soon") || "قريباً"}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-200 ${isSelected ? 'bg-white/10 opacity-100' : 'bg-stone-900/5 opacity-0 group-hover:opacity-100'}`}>
                              <ChevronRight className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-stone-500'} ${isRtl ? "rotate-180" : ""}`} />
                            </div>
                          </div>
                        )}
                      </div>
                      {card.description && (
                        <p className={`relative z-10 mt-3 line-clamp-2 text-[11px] font-medium leading-5 ${isSelected ? 'text-white/60' : 'text-stone-500'}`}>
                          {card.description}
                        </p>
                      )}
                      {msgOf(card.id) ? (
                        <p className={`relative z-10 mt-2 text-[11px] leading-5 ${isSelected ? 'text-white/60' : 'text-stone-500'}`}>
                          {msgOf(card.id)}
                        </p>
                      ) : null}
                    </motion.button>
                  );
                })}
              </div>

              {/* Selected-service panel */}
              {selectedCard && (() => {
                const status = statusOf(selectedCard.id);
                const isAdminRole = (user as any)?.role === 'admin';
                const isSoon = status === 'soon';
                return (
                  <motion.aside
                    key={selectedCard.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="bg-white rounded-3xl border border-stone-900/10 shadow-[0_16px_48px_rgba(0,0,0,0.08)] p-6 sm:p-7 lg:sticky lg:top-6"
                    aria-label={selectedCard.title}
                  >
                    <p className="text-[11px] font-bold text-stone-500 mb-3">
                      {isRtl ? "تفاصيل الخدمة المختارة" : "Selected service details"}
                    </p>
                    <h2 className="text-2xl font-bold text-stone-900 leading-snug mb-3">
                      {selectedCard.custom ? selectedCard.title : t(`services.${selectedCard.id}`)}
                    </h2>
                    <p className="text-sm leading-loose text-stone-600 mb-6">
                      {selectedCard.description}
                    </p>
                    <div className="flex flex-col gap-3">
                      <button
                        type="button"
                        onClick={() => startService(selectedCard)}
                        className="w-full rounded-2xl bg-stone-900 px-5 py-3.5 font-bold text-white hover:bg-stone-800 transition-colors"
                      >
                        {isRtl ? "ابدأ طلب الخدمة" : "Start a service request"}
                      </button>
                      <button
                        type="button"
                        onClick={exitToDoor}
                        className="w-full rounded-2xl border border-stone-900/15 bg-white px-5 py-3.5 font-bold text-stone-700 hover:bg-stone-100 transition-colors"
                      >
                        {isRtl ? "الرجوع للخارج" : "Go back outside"}
                      </button>
                      {isAdminRole && isSoon && (
                        <button
                          type="button"
                          onClick={() => router.push(`/services/form?type=${encodeURIComponent(selectedCard.id)}&preview=1`)}
                          className="w-full rounded-2xl border border-stone-900/10 bg-stone-50 px-5 py-3 font-bold text-stone-500 hover:text-stone-800 transition-colors text-sm"
                        >
                          معاينة كمسؤول
                        </button>
                      )}
                    </div>
                  </motion.aside>
                );
              })()}
            </motion.main>
          </section>
        )}
      </DoorGateway>
    </div>
  );
}
