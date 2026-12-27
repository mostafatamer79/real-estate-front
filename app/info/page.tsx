"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { PolicyDocument } from "@/components/PolicyDocument";
import { IP_KEY } from "@/lib/default-info-content";
import { isPrivacyLink, policyTabs } from "@/lib/policy-content";
import { TabsContent } from "@/components/ui/tabs";
import { SegmentedTabs, SegmentedList, SegmentedTrigger } from "@/components/ui/mobile-tabs";
import {
  Shield,
  Copyright,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useSectionGuard } from "@/hooks/useSectionGuard";
import ComingSoonOverlay from "@/components/ComingSoonOverlay";
import { infoContentApi, type InfoBlock, type InfoTab } from "@/lib/api";
import { resolveInfoTab, safeNavigateBack } from "@/lib/redesign-chat11-content";

function InfoPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useLanguage();
  const { isOpen, message, isAdmin } = useSectionGuard("info");
  const isRtl = language === "ar";

  const handleBack = () => {
    safeNavigateBack(router, "/");
  };

  const [infoTabs, setInfoTabs] = useState<InfoTab[] | null>(null);
  const [infoBlocks, setInfoBlocks] = useState<InfoBlock[] | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [infoError, setInfoError] = useState<string | null>(null);

  const loadInfo = useCallback(async () => {
    setInfoLoading(true);
    setInfoError(null);
    try {
      const res = await infoContentApi.getAll();
      setInfoTabs(Array.isArray(res.data?.tabs) ? res.data.tabs : []);
      setInfoBlocks(Array.isArray(res.data?.blocks) ? res.data.blocks : []);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : null;
      setInfoError(errMsg || (isRtl ? "تعذر تحميل محتوى المعلومات" : "Failed to load info content"));
      setInfoTabs(null);
      setInfoBlocks(null);
    } finally {
      setInfoLoading(false);
    }
  }, [isRtl]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  const tabsToRender = useMemo(
    () => policyTabs(infoTabs ?? [], infoBlocks ?? [], isRtl),
    [infoTabs, infoBlocks, isRtl],
  );
  const requested = searchParams.get("tab");
  const activeTab = resolveInfoTab(requested, tabsToRender, "terms");

  useEffect(() => {
    if (infoLoading || !isPrivacyLink(requested) || activeTab !== "terms") return;
    document.getElementById("usage")?.scrollIntoView({ block: "start" });
  }, [activeTab, requested, infoLoading, tabsToRender]);

  const handleTabChange = (val: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", val);
    router.replace(`/info?${params.toString()}`, { scroll: false });
  };

  if (!isOpen) {
    return (
      <ComingSoonOverlay
        sectionName={t("footer.support") || (isRtl ? "المعلومات" : "Information")}
        message={message}
        isAdmin={isAdmin}
      />
    );
  }

  return (
    <div
      className="calm-page calm-screen min-h-screen bg-background dark:bg-slate-950 text-foreground dark:text-white pb-20 pt-24"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-full">
        {/* Safe Back Navigation */}
        <div className="mb-6">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border dark:border-white/10 bg-muted/70 dark:bg-card/5 px-4 text-xs font-black text-muted-foreground dark:text-slate-300 transition-all hover:bg-muted hover:dark:bg-card/10 hover:text-foreground hover:dark:text-white"
          >
            {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {isRtl ? "رجوع" : "Back"}
          </button>
        </div>

        {/* Error Banner with Retry */}
        {infoError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-bold text-amber-700 dark:text-amber-400">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{infoError}</span>
            </div>
            <button
              type="button"
              onClick={loadInfo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/20 px-3 py-1.5 font-black text-[11px] uppercase tracking-wider text-amber-800 dark:text-amber-300 hover:bg-amber-500/30 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isRtl ? "إعادة المحاولة" : "Retry"}</span>
            </button>
          </div>
        )}

        {infoLoading && <p role="status">{isRtl ? "جارٍ التحميل…" : "Loading…"}</p>}
        {tabsToRender.length > 0 && (
          <SegmentedTabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="w-full space-y-8"
            dir={isRtl ? "rtl" : "ltr"}
          >
            <SegmentedList
              pillClassName="bg-card dark:bg-slate-900 border border-border dark:border-white/10 shadow-sm"
              className="grid grid-flow-col auto-cols-fr auto-rows-fr h-auto min-h-14 items-stretch rounded-2xl bg-muted/80 dark:bg-card/5 border border-border dark:border-white/5 p-1.5 w-full gap-2"
            >
              {tabsToRender.map((tab) => {
                const Icon = tab.key === IP_KEY ? Copyright : Shield;
                return (
                  <SegmentedTrigger
                    key={tab.key}
                    value={tab.key}
                    className="flex items-center justify-center min-w-0 whitespace-normal px-2 rounded-xl min-h-11 gap-2 data-[state=active]:bg-card dark:data-[state=active]:bg-slate-900 data-[state=active]:text-foreground dark:data-[state=active]:text-white font-black text-xs transition-all uppercase tracking-tighter max-md:justify-center max-md:rounded-full max-md:h-auto max-md:min-h-12 max-md:px-2 max-md:text-xs"
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.title}</span>
                  </SegmentedTrigger>
                );
              })}
            </SegmentedList>

            {tabsToRender.map(tab => (
              <TabsContent key={tab.key} value={tab.key}>
                <PolicyDocument ar={isRtl} tab={tab} />
              </TabsContent>
            ))}
          </SegmentedTabs>
        )}
      </div>
    </div>
  );
}

export default function InfoPage() {
  return (
    <Suspense
      fallback={
        <div className="calm-page calm-screen min-h-screen bg-background dark:bg-slate-950 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-border dark:border-white/10 border-t-amber-500 rounded-full animate-spin" />
        </div>
      }
    >
      <InfoPageContent />
    </Suspense>
  );
}
