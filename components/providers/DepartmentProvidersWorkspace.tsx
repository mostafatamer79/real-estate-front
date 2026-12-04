"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Clock,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { loginHref } from "@/lib/auth-navigation";
import { canAccessDepartment } from "@/lib/redesign-department-navigation";
import {
  licenseDatesError,
  providerLicenseExpired,
} from "@/lib/provider-license-dates";
import {
  deliveryLabel,
  providerActivationStateLabel,
  providerApi,
  providerDestinationLabel,
  providerError,
  type DeliveryMode,
  type DepartmentProviderMember,
  type ProviderOpportunity,
  type ProviderProfile,
} from "@/lib/providers";
import {
  calculateMaxOffer,
  calculateMinOffer,
  hasDepartmentProviderAccess,
  OFFER_NOTE_MAX_LENGTH,
  OFFER_NOTE_MIN_LENGTH,
  resolveEffectiveActivationState,
  validateOfferSubmission,
} from "@/lib/redesign-chat02-provider-helpers";
import ProviderStatusBanner from "@/components/providers/ProviderStatusBanner";
import ProviderOpportunityCard from "@/components/providers/ProviderOpportunityCard";
import ProviderOfferDialog from "@/components/providers/ProviderOfferDialog";
import { Button } from "@/components/ui/button";
import styles from "@/app/service-providers/provider-registration.module.css";

export default function DepartmentProvidersWorkspace({
  destination,
}: {
  destination: "marketing" | "legal";
}) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const { language } = useLanguage();
  const ar = language === "ar";
  const arRef = useRef(ar);
  arRef.current = ar;

  const mountedRef = useRef(true);
  const loadRevision = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Staff member directory state
  const [members, setMembers] = useState<DepartmentProviderMember[]>([]);
  const [membersTotal, setMembersTotal] = useState(0);
  const [membersPage, setMembersPage] = useState(1);
  const [membersError, setMembersError] = useState("");

  // Provider scoped opportunities state
  const [opportunities, setOpportunities] = useState<ProviderOpportunity[]>([]);
  const [oppTotal, setOppTotal] = useState(0);
  const [oppPage, setOppPage] = useState(1);
  const [oppDisplayedPage, setOppDisplayedPage] = useState(1);
  const [oppLoading, setOppLoading] = useState(false);
  const [oppError, setOppError] = useState("");

  // Offer dialog state
  const [selected, setSelected] = useState<ProviderOpportunity | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<DeliveryMode>("online");
  const [offerNote, setOfferNote] = useState("");
  const [offerError, setOfferError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submittingOffer, setSubmittingOffer] = useState(false);

  const workspacePath =
    destination === "marketing"
      ? "/marketing/providers"
      : "/services/legal/providers";
  const departmentHomePath =
    destination === "marketing" ? "/marketing" : "/services/legal";

  const isStaff = canAccessDepartment(user, destination);

  const load = useCallback(
    async (targetOppPage = oppPage, targetMembersPage = membersPage) => {
      if (!user) return;
      const revision = ++loadRevision.current;
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError("");
      setMembersError("");
      setOppError("");

      try {
        let nextProfile: ProviderProfile | null = null;
        try {
          const mineRes = await providerApi.mine();
          nextProfile = mineRes.data || null;
        } catch (mineErr) {
          // Staff without provider profile may get null/404; only surface non-404 if not staff
          const status = (mineErr as { response?: { status?: number } })
            ?.response?.status;
          if (!isStaff && status !== 404) {
            throw mineErr;
          }
        }

        if (revision !== loadRevision.current || !mountedRef.current) return;
        setProfile(nextProfile);

        const isDeptProvider = hasDepartmentProviderAccess(
          nextProfile,
          destination,
        );
        const isActiveProvider =
          !!nextProfile &&
          isDeptProvider &&
          resolveEffectiveActivationState(nextProfile) === "active" &&
          !licenseDatesError(nextProfile) &&
          !providerLicenseExpired(nextProfile);

        const tasks: Promise<void>[] = [];

        if (isStaff) {
          tasks.push(
            providerApi
              .departmentMembers(destination, targetMembersPage)
              .then((res) => {
                if (revision !== loadRevision.current || !mountedRef.current)
                  return;
                setMembers(res.data?.items || []);
                setMembersTotal(res.data?.total || 0);
              })
              .catch((err) => {
                if (revision !== loadRevision.current || !mountedRef.current)
                  return;
                setMembersError(
                  providerError(
                    err,
                    arRef.current
                      ? "تعذر تحميل قائمة مزودي القسم"
                      : "Could not load department provider members",
                  ),
                );
              }),
          );
        } else {
          setMembers([]);
          setMembersTotal(0);
        }

        if (isActiveProvider) {
          setOppLoading(true);
          tasks.push(
            providerApi
              .opportunities(targetOppPage, { scope: destination })
              .then((res) => {
                if (revision !== loadRevision.current || !mountedRef.current)
                  return;
                setOpportunities(res.data?.items || []);
                setOppTotal(res.data?.total || 0);
                setOppDisplayedPage(targetOppPage);
              })
              .catch((err) => {
                if (revision !== loadRevision.current || !mountedRef.current)
                  return;
                setOppError(
                  providerError(
                    err,
                    arRef.current
                      ? "تعذر تحميل فرص القسم المتاحة"
                      : "Could not load department opportunities",
                  ),
                );
              })
              .finally(() => {
                if (revision === loadRevision.current && mountedRef.current) {
                  setOppLoading(false);
                }
              }),
          );
        } else {
          setOpportunities([]);
          setOppTotal(0);
          setOppDisplayedPage(1);
          setOppLoading(false);
        }

        await Promise.all(tasks);
      } catch (err) {
        if (revision !== loadRevision.current || !mountedRef.current) return;
        setError(
          providerError(
            err,
            arRef.current
              ? "تعذر تحميل مساحة مزودي القسم"
              : "Could not load department providers workspace",
          ),
        );
      } finally {
        if (revision === loadRevision.current && mountedRef.current) {
          hasLoadedOnceRef.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user, destination, isStaff, oppPage, membersPage],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(loginHref(workspacePath));
      return;
    }
    if (isAuthenticated && user) {
      void load(oppPage, membersPage);
    }
  }, [
    isLoading,
    isAuthenticated,
    user,
    router,
    workspacePath,
    load,
    oppPage,
    membersPage,
  ]);

  const submitOffer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || busy || submittingOffer) return;

    const numericAmount = Number(amount);
    const minAllowed = calculateMinOffer(profile);
    const maxAllowed = calculateMaxOffer(profile);
    const validation = validateOfferSubmission(
      numericAmount,
      mode,
      profile,
      selected,
      offerNote,
    );

    if (!validation.valid) {
      if (validation.errorKey === "below_min") {
        setOfferError(
          ar
            ? `قيمة العرض أقل من الحد الأدنى المسموح (${minAllowed} ر.س)`
            : `Offer amount is below minimum allowed (${minAllowed} SAR)`,
        );
      } else if (validation.errorKey === "above_max") {
        setOfferError(
          ar
            ? `قيمة العرض تتجاوز الحد الأقصى المسموح (${maxAllowed} ر.س)`
            : `Offer amount exceeds maximum allowed (${maxAllowed} SAR)`,
        );
      } else if (validation.errorKey === "invalid_delivery_mode") {
        setOfferError(
          ar
            ? "طريقة تقديم الخدمة المحددة غير مسموحة لهذه الفرصة"
            : "Selected delivery mode is not permitted for this opportunity",
        );
      } else if (validation.errorKey === "note_too_short") {
        setOfferError(
          ar
            ? `يرجى كتابة وصف واضح لطريقة العمل (${OFFER_NOTE_MIN_LENGTH} أحرف على الأقل)`
            : `Please enter a work approach description (at least ${OFFER_NOTE_MIN_LENGTH} characters)`,
        );
      } else if (validation.errorKey === "note_too_long") {
        setOfferError(
          ar
            ? `وصف طريقة العمل يتجاوز الحد الأقصى (${OFFER_NOTE_MAX_LENGTH} حرف)`
            : `Work description exceeds maximum length (${OFFER_NOTE_MAX_LENGTH} characters)`,
        );
      } else {
        setOfferError(
          ar
            ? "يرجى تحديد مبلغ صالح للعرض"
            : "Please enter a valid offer amount",
        );
      }
      return;
    }

    setSubmittingOffer(true);
    setBusy(true);
    setOfferError("");

    try {
      await providerApi.offer(selected.id, {
        amount: numericAmount,
        deliveryMode: mode,
        note: offerNote.trim(),
      });
      if (!mountedRef.current) return;
      setSelected(null);
      setAmount("");
      setOfferNote("");
      await load(oppPage, membersPage);
    } catch (err) {
      if (!mountedRef.current) return;
      setOfferError(
        providerError(
          err,
          ar
            ? "تعذر إرسال العرض للإدارة"
            : "Could not submit offer to administration",
        ),
      );
    } finally {
      if (mountedRef.current) {
        setSubmittingOffer(false);
        setBusy(false);
      }
    }
  };

  if (isLoading || !isAuthenticated || !user) {
    return (
      <main className={styles.pageContainer} dir={ar ? "rtl" : "ltr"}>
        <div className={styles.innerWrap}>
          <div
            role="status"
            className={`${styles.alertBox} ${styles.alertBoxPending}`}
          >
            <Clock className="size-5 shrink-0 animate-pulse" />
            <span>
              {ar
                ? "جارٍ التحقق من الصلاحيات والتحميل…"
                : "Checking access and loading…"}
            </span>
          </div>
        </div>
      </main>
    );
  }

  const isDeptProvider = hasDepartmentProviderAccess(profile, destination);
  const activationState = resolveEffectiveActivationState(profile);
  const isActiveDeptProvider = isDeptProvider && activationState === "active";
  const licenseBlocked =
    !!profile &&
    (!!licenseDatesError(profile, ar) || providerLicenseExpired(profile));
  const title =
    destination === "marketing"
      ? ar
        ? "مساحة مزودي التسويق العقاري"
        : "Marketing Providers Workspace"
      : ar
        ? "مساحة مزودي الخدمات القانونية والتوثيق"
        : "Legal & Notary Providers Workspace";

  return (
    <main className={styles.pageContainer} dir={ar ? "rtl" : "ltr"}>
      <div className={styles.innerWrap}>
        {/* Top Bar */}
        <header className={styles.topNav}>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={isStaff ? departmentHomePath : "/department-hub"}
              className={styles.backBtn}
            >
              {ar ? (
                <ArrowRight className="size-4" />
              ) : (
                <ArrowLeft className="size-4" />
              )}
              <span>
                {isStaff
                  ? ar
                    ? `العودة إلى ${providerDestinationLabel(destination, true)}`
                    : `Back to ${providerDestinationLabel(destination, false)}`
                  : ar
                    ? "العودة إلى مركز الإدارات"
                    : "Back to Department Hub"}
              </span>
            </Link>
            <Link href="/service-providers" className={styles.backBtn}>
              <Briefcase className="size-4" />
              <span>{ar ? "ملف المزود والحالة" : "Provider Profile"}</span>
            </Link>
          </div>
          {refreshing && (
            <div
              role="status"
              className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
            >
              <RefreshCw className="size-3.5 animate-spin text-[var(--pr-gold)]" />
              <span>{ar ? "جارٍ التحديث…" : "Refreshing…"}</span>
            </div>
          )}
        </header>

        {/* Hero */}
        <section className={styles.heroHeader}>
          <span className={styles.heroEyebrow}>
            <ShieldCheck className="size-3.5" />
            {providerDestinationLabel(destination, ar)}
          </span>
          <h1 className={styles.heroTitle}>{title}</h1>
          <p className={styles.heroSubtitle}>
            {destination === "marketing"
              ? ar
                ? "مساحة مخصصة لمزودي التسويق العقاري المعتمدين وفريق القسم، منفصلة عن سوق الخدمات العامة."
                : "Dedicated workspace for approved marketing providers and department staff, separated from general services."
              : ar
                ? "مساحة مخصصة للمحامين والموثقين المعتمدين وفريق الإدارة القانونية، منفصلة عن سوق الخدمات العامة."
                : "Dedicated workspace for approved legal providers, notaries, and legal staff, separated from general services."}
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className={`${styles.alertBox} ${styles.alertBoxDanger}`}
          >
            <AlertCircle className="size-5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void load(oppPage, membersPage)}
              className={styles.secondaryBtn}
            >
              <RefreshCw className="size-3.5" />
              <span>{ar ? "إعادة المحاولة" : "Retry"}</span>
            </button>
          </div>
        )}

        {loading && (
          <div
            role="status"
            className={`${styles.alertBox} ${styles.alertBoxPending}`}
          >
            <Clock className="size-5 shrink-0 animate-spin text-[var(--pr-gold)]" />
            <span>
              {ar ? "جارٍ تحميل بيانات القسم…" : "Loading department data…"}
            </span>
          </div>
        )}

        {/* Access restriction for users who are neither staff nor department providers */}
        {!loading && !isStaff && !isDeptProvider && (
          <section
            role="alert"
            className={`${styles.statusCard} ${styles.statusCardSuspended}`}
          >
            <h2 className="text-base font-bold text-[var(--pr-ink)]">
              {ar
                ? "غير مصرح بالوصول إلى مساحة هذا القسم"
                : "Department workspace access required"}
            </h2>
            <p className="text-sm text-[var(--pr-muted)]">
              {ar
                ? "هذه المساحة مخصصة لمزودي هذا القسم المعتمدين وموظفي القسم المصرح لهم فقط."
                : "This workspace is restricted to enrolled providers for this department and authorized department staff."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/service-providers">
                  {ar
                    ? "التقديم أو مراجعة حالة ملفك"
                    : "Apply or check provider status"}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/services">
                  {ar ? "العودة للخدمات" : "Back to services"}
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Department Provider Status & Scoped Opportunities */}
        {!loading && isDeptProvider && (
          <>
            <ProviderStatusBanner
              profile={profile}
              nafathVerifiedAt={user.nafathVerifiedAt}
              ar={ar}
              showProgression={!isActiveDeptProvider}
              onRefresh={() => void load(oppPage, membersPage)}
            />

            {!isActiveDeptProvider ? (
              <div className={`${styles.alertBox} ${styles.alertBoxPending}`}>
                <AlertCircle className="size-5 shrink-0" />
                <div className="flex-1 space-y-2">
                  <p className="text-sm font-semibold">
                    {ar
                      ? "تُعرض فرص القسم هنا بعد اكتمال اعتماد ملفك وتوثيق نفاذ وسداد أي رسوم تفعيل مقررة."
                      : "Department opportunities unlock once your application is approved, Nafath-verified, and any activation invoice is paid."}
                  </p>
                  <Link href="/service-providers" className={styles.secondaryBtn}>
                    <ExternalLink className="size-4" />
                    <span>
                      {ar
                        ? "استكمال خطوات التفعيل"
                        : "Complete activation steps"}
                    </span>
                  </Link>
                </div>
              </div>
            ) : (
              <section
                aria-label={
                  ar
                    ? "فرص القسم المتاحة"
                    : "Scoped department opportunities"
                }
                className="space-y-4"
              >
                <div className={styles.sectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {destination === "marketing"
                        ? ar
                          ? "فرص وطلبات التسويق المتاحة"
                          : "Available Marketing Opportunities"
                        : ar
                          ? "الفرص والطلبات القانونية المتاحة"
                          : "Available Legal Opportunities"}
                    </h2>
                    <p className="text-xs text-[var(--pr-muted)] mt-0.5">
                      {ar
                        ? "تظهر الطلبات المطابقة لصلاحياتك داخل هذا القسم فقط."
                        : "Only requests scoped to your approved department access are shown."}
                    </p>
                  </div>
                  {oppTotal > 0 && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--pr-surface-subtle)] border border-[var(--pr-border)]">
                      {ar ? `الإجمالي: ${oppTotal}` : `Total: ${oppTotal}`}
                    </span>
                  )}
                </div>

                {oppLoading ? (
                  <div
                    role="status"
                    className={`${styles.alertBox} ${styles.alertBoxPending}`}
                  >
                    <RefreshCw className="size-4 animate-spin text-[var(--pr-gold)]" />
                    <span>
                      {ar
                        ? "جارٍ تحميل فرص القسم…"
                        : "Loading department opportunities…"}
                    </span>
                  </div>
                ) : oppError ? (
                  <div
                    role="alert"
                    className={`${styles.alertBox} ${styles.alertBoxDanger}`}
                  >
                    <AlertCircle className="size-5 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm">{oppError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void load(oppPage, membersPage)}
                      className={styles.secondaryBtn}
                    >
                      <RefreshCw className="size-3.5" />
                      <span>{ar ? "إعادة المحاولة" : "Retry"}</span>
                    </button>
                  </div>
                ) : !opportunities.length ? (
                  <div
                    className={`${styles.alertBox} ${styles.alertBoxPending}`}
                  >
                    <FileText className="size-5 shrink-0 text-[var(--pr-gold)]" />
                    <span>
                      {ar
                        ? "لا توجد فرص متاحة في هذا القسم حالياً."
                        : "No opportunities currently available in this department."}
                    </span>
                  </div>
                ) : (
                  <div className={styles.opportunitiesGrid}>
                    {opportunities.map((item) => (
                      <ProviderOpportunityCard
                        key={item.id}
                        item={item}
                        profile={profile}
                        licenseBlocked={licenseBlocked}
                        isPageLoading={loading || refreshing || oppLoading}
                        isBusy={busy}
                        ar={ar}
                        onSelect={(opp) => {
                          setSelected(opp);
                          setAmount("");
                          setOfferNote("");
                          setOfferError("");
                          const modes = opp.availableDeliveryModes ??
                            profile?.deliveryModes ?? ["online"];
                          setMode(modes[0] || "online");
                        }}
                      />
                    ))}
                  </div>
                )}

                {oppTotal > 30 && (
                  <nav
                    aria-label={ar ? "تنقل الصفحات" : "Pagination"}
                    className={styles.paginationBar}
                  >
                    <button
                      type="button"
                      disabled={
                        oppDisplayedPage <= 1 ||
                        loading ||
                        refreshing ||
                        oppLoading
                      }
                      onClick={() => setOppPage(oppDisplayedPage - 1)}
                      className={styles.secondaryBtn}
                    >
                      {ar ? "السابق" : "Previous"}
                    </button>
                    <span className={styles.pageIndicator}>
                      {oppDisplayedPage} / {Math.ceil(oppTotal / 30)}
                    </span>
                    <button
                      type="button"
                      disabled={
                        oppDisplayedPage * 30 >= oppTotal ||
                        loading ||
                        refreshing ||
                        oppLoading
                      }
                      onClick={() => setOppPage(oppDisplayedPage + 1)}
                      className={styles.secondaryBtn}
                    >
                      {ar ? "التالي" : "Next"}
                    </button>
                  </nav>
                )}
              </section>
            )}
          </>
        )}

        {/* Staff-Only Approved Department Provider Members Directory */}
        {!loading && isStaff && (
          <section
            aria-label={
              ar
                ? "المزودون المعتمدون في القسم"
                : "Approved department provider members"
            }
            className={`${styles.statusCard} space-y-4`}
          >
            <div className={styles.sectionHeader}>
              <div className="flex items-center gap-2">
                <Users className="size-5 text-[var(--pr-gold)]" />
                <div>
                  <h2 className={styles.sectionTitle}>
                    {ar
                      ? "المزودون المعتمدون في القسم"
                      : "Approved Department Provider Members"}
                  </h2>
                  <p className="text-xs text-[var(--pr-muted)]">
                    {ar
                      ? "قائمة مختصرة بالمزودين المعتمدين ضمن هذا القسم (للموظفين المصرح لهم)."
                      : "Directory of approved providers enrolled in this department (authorized staff view)."}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={refreshing}
                onClick={() => void load(oppPage, membersPage)}
              >
                <RefreshCw className="size-3.5" />
                <span>{ar ? "تحديث" : "Refresh"}</span>
              </Button>
            </div>

            {membersError ? (
              <div
                role="alert"
                className={`${styles.alertBox} ${styles.alertBoxDanger}`}
              >
                <AlertCircle className="size-5 shrink-0" />
                <span>{membersError}</span>
              </div>
            ) : !members.length ? (
              <p className="text-sm text-[var(--pr-muted)]">
                {ar
                  ? "لا يوجد مزودون معتمدون في هذا القسم حالياً."
                  : "No approved provider members in this department yet."}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {members.map((member) => {
                  const fullName =
                    [member.firstName, member.lastName]
                      .filter(Boolean)
                      .join(" ") || `#${member.id.slice(0, 8)}`;
                  const mp = member.providerProfile || {};
                  const memberActivation =
                    mp.activationState ||
                    (mp.status === "approved" ? "active" : undefined);

                  return (
                    <article
                      key={member.id}
                      className="rounded-xl border border-[var(--pr-border)] bg-[var(--pr-surface-subtle)] p-4 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-[var(--pr-ink)]">
                          {fullName}
                        </h3>
                        {memberActivation && (
                          <span className="rounded-full border border-[var(--pr-border)] bg-[var(--pr-surface)] px-2.5 py-0.5 text-xs font-semibold">
                            {providerActivationStateLabel(memberActivation, ar)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--pr-muted)]">
                        {mp.kind === "notary"
                          ? ar
                            ? "موثق معتمد"
                            : "Licensed Notary"
                          : destination === "marketing"
                            ? ar
                              ? "مزود تسويق"
                              : "Marketing Provider"
                            : ar
                              ? "مزود قانوني"
                              : "Legal Provider"}
                        {mp.city ? ` · ${mp.city}` : ""}
                        {Array.isArray(mp.deliveryModes) &&
                        mp.deliveryModes.length > 0
                          ? ` · ${mp.deliveryModes.map((m) => deliveryLabel(m, ar)).join("، ")}`
                          : ""}
                      </p>
                      {mp.specializationTitle && (
                        <p className="text-xs text-[var(--pr-ink-secondary)]">
                          {mp.specializationTitle}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {membersTotal > 30 && (
              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={membersPage <= 1 || refreshing}
                  onClick={() => setMembersPage((p) => Math.max(1, p - 1))}
                >
                  {ar ? "السابق" : "Previous"}
                </Button>
                <span className="text-xs font-semibold">{membersPage}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={membersPage * 30 >= membersTotal || refreshing}
                  onClick={() => setMembersPage((p) => p + 1)}
                >
                  {ar ? "التالي" : "Next"}
                </Button>
              </div>
            )}
          </section>
        )}

        {/* Shared Offer Modal */}
        <ProviderOfferDialog
          selected={selected}
          profile={profile}
          amount={amount}
          mode={mode}
          offerNote={offerNote}
          offerError={offerError}
          busy={busy}
          submittingOffer={submittingOffer}
          licenseBlocked={licenseBlocked}
          ar={ar}
          onAmountChange={setAmount}
          onModeChange={setMode}
          onNoteChange={setOfferNote}
          onClose={() => {
            setSelected(null);
            setOfferError("");
          }}
          onSubmit={submitOffer}
        />
      </div>
    </main>
  );
}
