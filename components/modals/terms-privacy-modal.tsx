"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PolicyDocument } from "@/components/PolicyDocument";
import { useLanguage } from "@/context/LanguageContext";
import { infoContentApi } from "@/lib/api";
import { policyTabs, type PolicyTab } from "@/lib/policy-content";

interface TermsPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "terms" | "privacy";
  hideTabs?: boolean;
}

export function TermsPrivacyModal(props: TermsPrivacyModalProps) {
  const { language } = useLanguage();
  if (!props.isOpen) return null;
  return <PolicyDialog key={language + props.defaultTab} {...props} ar={language === "ar"} />;
}

function PolicyDialog({ ar, onClose, defaultTab, hideTabs }: TermsPrivacyModalProps & { ar: boolean }) {
  const [selected, setSelected] = useState<PolicyTab["key"]>("terms");
  const [tabs, setTabs] = useState<PolicyTab[] | null>(null);
  const [failed, setFailed] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    infoContentApi.getAll().then(({ data }) => {
      if (!cancelled) setTabs(policyTabs(data.tabs, data.blocks, ar));
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [ar]);

  const active = tabs?.find(tab => tab.key === selected) ?? tabs?.[0];
  useEffect(() => {
    if (tabs?.length === 0) onClose();
  }, [onClose, tabs]);

  useEffect(() => {
    if (!active) return;
    const container = body.current;
    if (!container) return;
    const privacy = defaultTab === "privacy" && active.key === "terms"
      ? container.querySelector<HTMLElement>('[data-policy-section="usage"]')
      : null;
    container.scrollTop = privacy?.offsetTop ?? 0;
  }, [active, defaultTab]);

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent aria-describedby={undefined} dir={ar ? "rtl" : "ltr"}
        className="calm-overlay max-w-4xl p-0 overflow-hidden bg-card rounded-[1.25rem] gap-0">
        <DialogTitle className="text-center font-black px-10 py-5">
          {active?.title ?? (ar ? "السياسات والأحكام" : "Policies and terms")}
        </DialogTitle>
        {!hideTabs && tabs && tabs.length > 1 && (
          <div className="grid grid-cols-2 gap-2 px-4">
            {tabs.map(tab => (
              <button type="button" key={tab.key} aria-pressed={active?.key === tab.key}
                onClick={() => setSelected(tab.key)}
                className="rounded-xl border px-2 py-3 text-sm font-bold aria-pressed:bg-muted aria-pressed:border-foreground">
                {tab.title}
              </button>
            ))}
          </div>
        )}
        <div ref={body} className="relative p-5 sm:p-8 max-h-[60dvh] overflow-y-auto custom-scrollbar">
          {failed ? <p role="alert">{ar ? "تعذر تحميل السياسات" : "Could not load policies"}</p>
            : active ? <PolicyDocument ar={ar} tab={active} compact />
            : <p role="status">{ar ? "جارٍ التحميل…" : "Loading…"}</p>}
        </div>
        <div className="p-4 bg-muted border-t flex justify-end">
          <button type="button" onClick={onClose} className="px-6 py-2.5 bg-card rounded-xl text-sm font-bold shadow-sm">
            {ar ? "إغلاق" : "Close"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
