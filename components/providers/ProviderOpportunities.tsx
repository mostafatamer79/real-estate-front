"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { providerApi, providerError, type DeliveryMode, type ProviderOpportunity, type ProviderProfile } from "@/lib/providers";
import { getBilingualCategoryLabel } from "@/lib/service-catalog";
import { generalServiceTree } from "@/lib/service-navigation";
import { licenseDatesError, providerLicenseExpired } from "@/lib/provider-license-dates";
import {
  hasGeneralProviderAccess, resolveEffectiveActivationState, validateOfferSubmission,
  calculateMaxOffer, calculateMinOffer,
} from "@/lib/redesign-chat02-provider-helpers";
import api from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProviderRequestPanel from "./ProviderRequestPanel";
import ProviderOpportunityCard from "./ProviderOpportunityCard";
import ProviderOfferDialog from "./ProviderOfferDialog";
import styles from "@/app/service-providers/provider-registration.module.css";

const categories = generalServiceTree();

type AdminRequest = Pick<ProviderOpportunity, "id" | "serviceType" | "category" | "city" | "district" | "description"> & {
  status: string;
  targetDepartment?: string;
};

function AdminRequestCard({ item, ar }: { item: AdminRequest; ar: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useLanguage();
  const status = "legal.status." + item.status;
  return (
    <article className="space-y-3 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-bold">{item.serviceType}</h3>
        <span className="text-sm">{t(status) === status ? item.status : t(status)}</span>
      </div>
      <p className="text-sm">{[item.city, item.district].filter(Boolean).join(" · ")}</p>
      {item.description && <p className="whitespace-pre-wrap break-words">{item.description}</p>}
      <button type="button" className={styles.secondaryBtn} aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? (ar ? "إخفاء العروض" : "Hide offers") : (ar ? "مراجعة العروض" : "Review offers")}
      </button>
      {expanded && <ProviderRequestPanel requestId={item.id} admin />}
    </article>
  );
}

function AdminRequests({ category, ar }: { category: string; ar: boolean }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<{ items: AdminRequest[]; total: number } | null>(null);
  const [error, setError] = useState("");
  function reload(nextPage: number) {
    setData(null);
    setError("");
    setPage(nextPage);
    setRevision(value => value + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    api.get<{ items: AdminRequest[]; total: number }>("/service-requests", {
      params: { page, limit: 30, category }, signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const items = data.items.filter(item => item.category === category &&
        !["legal", "marketing"].includes(item.targetDepartment?.toLowerCase() || ""));
      setError("");
      setData({ items, total: data.total });
    }).catch(err => {
      if (!controller.signal.aborted) setError(providerError(err, ar ? "تعذر تحميل الطلبات" : "Could not load requests"));
    });
    return () => controller.abort();
  }, [category, page, revision, ar]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/service-providers" className={styles.secondaryBtn}>
          {ar ? "إدارة حسابات المزودين" : "Manage provider accounts"}
        </Link>
        <button type="button" className={styles.secondaryBtn} onClick={() => reload(page)}>
          {ar ? "تحديث" : "Refresh"}
        </button>
      </div>
      {error ? <p role="alert">{error}</p> : !data ? <p role="status">{ar ? "جارٍ تحميل الطلبات…" : "Loading requests…"}</p> : (
        <>
          {!data.items.length && <p>{ar ? "لا توجد طلبات مطابقة في هذه الصفحة." : "No matching requests on this page."}</p>}
          {data.items.map(item => <AdminRequestCard key={item.id} item={item} ar={ar} />)}
          {(page > 1 || data.total > 30) && (
            <nav className={styles.paginationBar}>
              <button type="button" disabled={page === 1} onClick={() => reload(page - 1)}>{ar ? "السابق" : "Previous"}</button>
              <span>{page}</span>
              <button type="button" disabled={page * 30 >= data.total} onClick={() => reload(page + 1)}>{ar ? "التالي" : "Next"}</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export default function ProviderOpportunities({ admin }: { admin: boolean }) {
  const { language } = useLanguage();
  const { settings } = useSettings();
  const ar = language === "ar";
  const tabs = admin ? categories : [{ id: "all", title: ar ? "الكل" : "All" }, ...categories];
  if (settings.moduleFlags.services === "disabled") return <p>{ar ? "الخدمات غير متاحة حالياً" : "Services currently unavailable"}</p>;
  return (
    <section dir={ar ? "rtl" : "ltr"} className={styles.pageContainer} style={{ minHeight: 0, padding: 0 }}>
      <Tabs dir={ar ? "rtl" : "ltr"} defaultValue={tabs[0].id} className="space-y-5">
        <TabsList aria-label={ar ? "أنواع الخدمات" : "Service types"}
          className="grid w-full grid-cols-1 gap-2 rounded-xl border p-2 sm:flex">
          {tabs.map(item => (
            <TabsTrigger key={item.id} value={item.id}
              className="min-h-12 flex-1 whitespace-normal rounded-lg px-2 text-center font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=inactive]:text-foreground">
              {getBilingualCategoryLabel(item.id, item.title, ar)}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(item => (
          <TabsContent key={item.id} value={item.id}>
            {admin ? <AdminRequests category={item.id} ar={ar} /> : <ProviderBids category={item.id === "all" ? "" : item.id} />}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

function ProviderBids({ category }: { category: string }) {
  const { language } = useLanguage();
  const ar = language === "ar";
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [results, setResults] = useState<{ items: ProviderOpportunity[]; total: number }>({ items: [], total: 0 });
  const [selected, setSelected] = useState<ProviderOpportunity | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<DeliveryMode>("online");
  const [note, setNote] = useState("");
  const [offerError, setOfferError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let current = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const { data } = await providerApi.mine();
        if (!current) return;
        setProfile(data);
        if (!data || resolveEffectiveActivationState(data) !== "active" ||
            !hasGeneralProviderAccess(data) || licenseDatesError(data) || providerLicenseExpired(data)) {
          setResults({ items: [], total: 0 });
          return;
        }
        const response = await providerApi.opportunities(page, { scope: "services", category: category || undefined });
        if (current) setResults(response.data);
      } catch (err) {
        if (current) setError(providerError(err, ar ? "تعذر تحميل الطلبات" : "Could not load requests"));
      } finally {
        if (current) setLoading(false);
      }
    }
    void load();
    return () => { current = false; };
  }, [category, page, revision, ar]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || sending || !profile || selected.ownOffer || selected.canOffer === false) return;
    const price = Number(amount);
    const check = validateOfferSubmission(price, mode, profile, selected, note);
    if (!check.valid || !Number.isFinite(price)) {
      const limit = check.errorKey === "above_max" ? calculateMaxOffer(profile) : calculateMinOffer(profile);
      setOfferError(check.errorKey === "above_max" ? (ar ? `الحد الأقصى ${limit} ر.س` : `Maximum ${limit} SAR`)
        : check.errorKey === "below_min" ? (ar ? `الحد الأدنى ${limit} ر.س` : `Minimum ${limit} SAR`)
        : ar ? "راجع مبلغ العرض وطريقة التنفيذ والوصف." : "Check the price, delivery mode and description.");
      return;
    }
    setSending(true);
    setOfferError("");
    try {
      await providerApi.offer(selected.id, { amount: price, deliveryMode: mode, note: note.trim() });
      setSelected(null);
      setSent(true);
      setLoading(true);
      setRevision(value => value + 1);
    } catch (err) {
      setOfferError(providerError(err, ar ? "تعذر إرسال العرض" : "Could not submit offer"));
    } finally {
      setSending(false);
    }
  }

  const active = profile && resolveEffectiveActivationState(profile) === "active" && hasGeneralProviderAccess(profile);
  const blocked = !!profile && (!!licenseDatesError(profile, ar) || providerLicenseExpired(profile));
  return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={styles.sectionTitle}>{ar ? "الطلبات المتاحة لتقديم العروض" : "Open requests for proposals"}</h2>
          <button type="button" className={styles.secondaryBtn} disabled={loading || sending}
            onClick={() => setRevision(value => value + 1)}>{ar ? "تحديث" : "Refresh"}</button>
        </div>
        {sent && <p role="status" className={styles.alertBoxSuccess}>{ar ? "تم إرسال عرضك بنجاح" : "Your offer was submitted"}</p>}
        {loading ? <p role="status">{ar ? "جارٍ تحميل الطلبات…" : "Loading requests…"}</p>
          : error ? <p role="alert">{error}</p>
          : !active || blocked ? (
            <div className="space-y-4">
              <p>{blocked ? (ar ? "يرجى تحديث بيانات الترخيص." : "Update your license details.")
                : ar ? "لعرض الطلبات وتقديم العروض، تحتاج إلى حساب مزود خدمات عامة مفعّل." : "Activate your general services provider account to browse and bid."}</p>
              <Link className={styles.primaryBtn} href="/service-providers">{ar ? "فتح ملف المزود" : "Open provider profile"}</Link>
            </div>
          ) : (
            <>
              <p>{ar ? `عدد الطلبات المتاحة: ${results.total}` : `Available requests: ${results.total}`}</p>
              {!results.items.length && <p>{ar ? "لا توجد طلبات مطابقة حالياً." : "No matching requests right now."}</p>}
              <div className={styles.opportunitiesGrid}>
                {results.items.map(item => (
                  <ProviderOpportunityCard showFullDescription key={item.id} item={item} profile={profile} licenseBlocked={blocked}
                    isPageLoading={loading} isBusy={sending} ar={ar} onSelect={request => {
                      setSelected(request);
                      setMode(request.availableDeliveryModes?.[0] ?? profile?.deliveryModes?.[0] ?? "online");
                      setNote("");
                      setAmount("");
                      setOfferError("");
                      setSent(false);
                    }} />
                ))}
              </div>
              {(page > 1 || results.total > 30) && (
                <nav className={styles.paginationBar}>
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{ar ? "السابق" : "Previous"}</button>
                  <span>{page}</span>
                  <button type="button" disabled={page * 30 >= results.total} onClick={() => setPage(page + 1)}>{ar ? "التالي" : "Next"}</button>
                </nav>
              )}
            </>
          )}
        <ProviderOfferDialog selected={selected} profile={profile} amount={amount} mode={mode} offerNote={note}
          offerError={offerError} busy={sending} submittingOffer={sending} licenseBlocked={blocked} ar={ar}
          onAmountChange={setAmount} onModeChange={setMode} onNoteChange={setNote}
          onClose={() => setSelected(null)} onSubmit={submit} />
      </div>
  );
}
