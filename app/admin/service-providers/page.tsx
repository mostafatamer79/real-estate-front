"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  formatLicenseDate,
  licenseDatesError,
  providerLicenseExpired,
} from "@/lib/provider-license-dates";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import {
  providerActivationStateLabel,
  providerApi,
  providerDestinationLabel,
  providerError,
  deliveryLabel,
  type InvitationDeliveryStatus,
  type ProviderDestination,
  type ProviderInvitation,
  type ProviderProfile,
  type ProviderUser,
  type ServiceGrant,
} from "@/lib/providers";
import {
  getBilingualCategoryLabel,
  getBilingualServiceLabel,
} from "@/lib/service-catalog";
import {
  categoriesFromServiceGrants,
  filterGeneralServiceGrants,
  normalizeServiceGrants,
} from "@/lib/service-navigation";
import {
  resolveEffectiveActivationState,
  resolveEffectiveDestination,
} from "@/lib/redesign-chat02-provider-helpers";
import ProviderRegistrationFieldsEditor from "@/components/providers/ProviderRegistrationFieldsEditor";
import ProviderSpecializationsEditor from "@/components/providers/ProviderSpecializationsEditor";
import ServiceCategoryTree from "@/components/providers/ServiceCategoryTree";
import ServiceGrantPicker from "@/components/providers/ServiceGrantPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function deliveryStatusLabel(status: InvitationDeliveryStatus, ar: boolean): string {
  const labels: Record<InvitationDeliveryStatus, { ar: string; en: string }> = {
    queued: { ar: "في قائمة الإرسال", en: "Queued" },
    sending: { ar: "جارٍ الإرسال", en: "Sending" },
    sent: { ar: "تم الإرسال", en: "Sent" },
    failed: { ar: "فشل الإرسال", en: "Failed" },
  };
  return ar ? labels[status].ar : labels[status].en;
}

function deliveryStatusBadgeClass(status: InvitationDeliveryStatus): string {
  if (status === "sent") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300";
  }
  if (status === "failed") {
    return "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300";
  }
  return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300";
}

export default function AdminProvidersPage() {
  const { language } = useLanguage();
  const { settings } = useSettings();
  const ar = language === "ar";

  const [items, setItems] = useState<ProviderUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [invitations, setInvitations] = useState<ProviderInvitation[]>([]);
  const [invTotal, setInvTotal] = useState(0);
  const [invPage, setInvPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Email Invitation Form State
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteDestination, setInviteDestination] =
    useState<ProviderDestination>("services");
  const [inviteServices, setInviteServices] = useState<ServiceGrant[]>([]);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState("");

  // Notice modal/inline form
  const [noticeTarget, setNoticeTarget] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState("");

  // Platform Controls State
  const [fee, setFee] = useState("");
  const [onlineAllCities, setOnlineAllCities] = useState(false);
  const [defaultCommissionPercent, setDefaultCommissionPercent] = useState("0");

  // Review Dialog State
  const [selected, setSelected] = useState<ProviderUser | null>(null);
  const licenseBlocked =
    !!selected &&
    (!!licenseDatesError(selected.providerProfile) ||
      providerLicenseExpired(selected.providerProfile));
  const [reviewDestination, setReviewDestination] =
    useState<ProviderDestination>("services");
  const [grantedServices, setGrantedServices] = useState<ServiceGrant[]>([]);
  const [legacyCategories, setLegacyCategories] = useState<string[]>([]);
  const [status, setStatus] = useState<ProviderProfile["status"]>("approved");
  const [agreementType, setAgreementType] = useState<"fixed" | "percentage">(
    "percentage",
  );
  const [useGlobalCommissionDefault, setUseGlobalCommissionDefault] =
    useState(true);
  const [value, setValue] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [activationFeeInput, setActivationFeeInput] = useState("");
  const [standaloneInvoiceAmount, setStandaloneInvoiceAmount] = useState("");
  const [standaloneInvoiceDesc, setStandaloneInvoiceDesc] = useState("");
  const [issuingInvoice, setIssuingInvoice] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listRes, controlsRes, invRes] = await Promise.all([
        providerApi.list(page),
        providerApi.controls(),
        providerApi.listInvitations(invPage),
      ]);
      setItems(listRes.data.items || []);
      setTotal(listRes.data.total || 0);
      setFee(
        controlsRes.data.notaryPlatformFee === null ||
          controlsRes.data.notaryPlatformFee === undefined
          ? ""
          : String(controlsRes.data.notaryPlatformFee),
      );
      setOnlineAllCities(Boolean(controlsRes.data.onlineAllCities));
      setDefaultCommissionPercent(
        typeof controlsRes.data.defaultCommissionPercent === "number" &&
          Number.isFinite(controlsRes.data.defaultCommissionPercent)
          ? String(controlsRes.data.defaultCommissionPercent)
          : "0",
      );
      setInvitations(invRes.data.items || []);
      setInvTotal(invRes.data.total || 0);
    } catch (err) {
      setError(
        providerError(
          err,
          ar ? "تعذر تحميل المزودين" : "Could not load providers",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [page, invPage, ar]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = (user: ProviderUser) => {
    const p = user.providerProfile;
    const effDest = resolveEffectiveDestination(p) || "services";
    setSelected(user);
    setStatus(p.status === "pending" ? "approved" : p.status);
    setReviewDestination(effDest);

    const initialServices =
      Array.isArray(p.services) && p.services.length > 0
        ? p.services
        : Array.isArray(p.requestedServices) && p.requestedServices.length > 0
          ? p.requestedServices
          : [];
    setGrantedServices(filterGeneralServiceGrants(initialServices));
    setLegacyCategories(
      p.categories?.length ? p.categories : p.requestedCategories || [],
    );

    const initialAgreementType = p.agreementType || "percentage";
    setAgreementType(initialAgreementType);
    if (
      initialAgreementType === "percentage" &&
      (p.agreementValue === undefined || p.agreementValue === null)
    ) {
      setUseGlobalCommissionDefault(true);
      setValue("");
    } else {
      setUseGlobalCommissionDefault(false);
      setValue(
        p.agreementValue === undefined || p.agreementValue === null
          ? ""
          : String(p.agreementValue),
      );
    }

    setMin(p.minOffer === undefined ? "" : String(p.minOffer));
    setMax(p.maxOffer === undefined ? "" : String(p.maxOffer));
    setActivationFeeInput(
      p.activationFee === undefined || p.activationFee === null
        ? ""
        : String(p.activationFee),
    );
    setStandaloneInvoiceAmount(
      typeof p.activationFee === "number" && p.activationFee > 0
        ? String(p.activationFee)
        : "",
    );
    setStandaloneInvoiceDesc("");
    setNote(p.reviewNote || "");
    setError("");
    setNotice("");
  };

  const review = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;

    const cleanServices =
      reviewDestination === "services"
        ? filterGeneralServiceGrants(normalizeServiceGrants(grantedServices))
        : [];
    const derivedCategories =
      reviewDestination === "services"
        ? cleanServices.length > 0
          ? categoriesFromServiceGrants(cleanServices)
          : legacyCategories.filter(
              (c) => c !== "legal" && !c.startsWith("legal_") && c !== "marketing",
            )
        : [reviewDestination];

    if (
      status === "approved" &&
      reviewDestination === "services" &&
      cleanServices.length === 0 &&
      derivedCategories.length === 0
    ) {
      setError(
        ar
          ? "يرجى تحديد خدمة واحدة على الأقل عند اعتماد مزود الخدمات العامة."
          : "Select at least one service grant when approving a general service provider.",
      );
      return;
    }

    if (
      status === "approved" &&
      agreementType === "percentage" &&
      !useGlobalCommissionDefault
    ) {
      const pct = Number(value);
      if (value.trim() === "" || !Number.isFinite(pct) || pct < 0 || pct > 100) {
        setError(
          ar
            ? "أدخل نسبة عمولة صالحة بين 0 و 100، أو اختر النسبة الافتراضية للمنصة."
            : "Enter a valid commission percentage between 0 and 100, or use the global default.",
        );
        return;
      }
    }

    setBusy(true);
    setError("");
    try {
      const trimmedActivationFee = activationFeeInput.trim();
      const parsedActivationFee =
        trimmedActivationFee === "" ? undefined : Number(trimmedActivationFee);

      await providerApi.review(selected.id, {
        status,
        destination: reviewDestination,
        services: cleanServices,
        categories: derivedCategories,
        agreementType,
        agreementValue:
          agreementType === "percentage" && useGlobalCommissionDefault
            ? null
            : value.trim() === ""
              ? null
              : Number(value),
        minOffer: min.trim() === "" ? undefined : Number(min),
        maxOffer: max.trim() === "" ? undefined : Number(max),
        activationFee: parsedActivationFee,
        reviewNote: note,
      });
      setSelected(null);
      setNotice(
        ar
          ? "تم حفظ قرار المراجعة وإشعار المزود."
          : "Review saved and provider notified.",
      );
      await load();
    } catch (err) {
      setError(
        providerError(
          err,
          ar ? "تعذر حفظ المراجعة" : "Could not save review",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const issueStandaloneActivationInvoice = async () => {
    if (!selected) return;
    const numericAmount = Number(standaloneInvoiceAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(
        ar
          ? "أدخل مبلغ فاتورة تفعيل أكبر من صفر."
          : "Enter an activation invoice amount greater than 0.",
      );
      return;
    }
    setIssuingInvoice(true);
    setError("");
    try {
      const res = await providerApi.createActivationInvoice(selected.id, {
        amount: numericAmount,
        description: standaloneInvoiceDesc.trim() || undefined,
      });
      setNotice(
        ar
          ? `تم إصدار فاتورة التفعيل بمبلغ ${res.data.total} ر.س وإشعار المزود.`
          : `Activation invoice issued for ${res.data.total} SAR and provider notified.`,
      );
      setActivationFeeInput(String(res.data.total));
      await load();
      setSelected(null);
    } catch (err) {
      setError(
        providerError(
          err,
          ar
            ? "تعذر إصدار فاتورة التفعيل"
            : "Could not issue activation invoice",
        ),
      );
    } finally {
      setIssuingInvoice(false);
    }
  };

  const accountAction = async (
    user: ProviderUser,
    action: "activate" | "restrict" | "archive",
  ) => {
    if (
      action === "archive" &&
      !window.confirm(
        ar
          ? "أرشفة الحساب ومنع دخوله؟ تُحفظ الطلبات والسجلات المالية."
          : "Archive this account and block sign-in? Requests and financial history remain.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await providerApi.accountAction(user.id, action);
      await load();
      setNotice(
        ar
          ? "تم تحديث حالة الحساب وإشعار المزود"
          : "Account updated and provider notified",
      );
    } catch (err) {
      setError(
        providerError(
          err,
          ar ? "تعذر تحديث الحساب" : "Could not update account",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const saveControls = async (event: React.FormEvent) => {
    event.preventDefault();
    const pct = Number(defaultCommissionPercent);
    if (
      defaultCommissionPercent.trim() === "" ||
      !Number.isFinite(pct) ||
      pct < 0 ||
      pct > 100
    ) {
      setError(
        ar
          ? "يجب أن تكون نسبة العمولة الافتراضية بين 0 و 100."
          : "Default commission percentage must be between 0 and 100.",
      );
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      await providerApi.saveControls({
        ...(fee.trim() !== "" ? { notaryPlatformFee: Number(fee) } : {}),
        onlineAllCities,
        defaultCommissionPercent: pct,
      });
      setNotice(
        ar
          ? "تم حفظ إعدادات العمولة الافتراضية وضوابط الموثق."
          : "Global commission default and notary controls saved.",
      );
      await load();
    } catch (err) {
      setError(
        providerError(err, ar ? "تعذر حفظ الإعدادات" : "Could not save controls"),
      );
    } finally {
      setBusy(false);
    }
  };

  const sendInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanEmail = inviteEmail.trim();
    if (!cleanEmail) return;

    setSendingInvite(true);
    setInviteError("");
    setNotice("");
    try {
      const cleanServices =
        inviteDestination === "services"
          ? filterGeneralServiceGrants(normalizeServiceGrants(inviteServices))
          : [];
      const res = await providerApi.createInvitation({
        email: cleanEmail,
        destination: inviteDestination,
        requestedServices: cleanServices,
        requestedCategories:
          inviteDestination === "services"
            ? categoriesFromServiceGrants(cleanServices)
            : [],
      });
      setInviteEmail("");
      setInviteServices([]);
      setNotice(
        ar
          ? `تم تسجيل الدعوة للبريد ${res.data.email} (${deliveryStatusLabel(res.data.deliveryStatus, true)}).`
          : `Invitation created for ${res.data.email} (${deliveryStatusLabel(res.data.deliveryStatus, false)}).`,
      );
      await load();
    } catch (err) {
      setInviteError(
        providerError(
          err,
          ar ? "تعذر إرسال دعوة البريد الإلكتروني" : "Could not send email invitation",
        ),
      );
    } finally {
      setSendingInvite(false);
    }
  };

  const resendInvitation = async (invitationId: string) => {
    setResendingId(invitationId);
    setInviteError("");
    setNotice("");
    try {
      const res = await providerApi.resendInvitation(invitationId);
      setNotice(
        ar
          ? `تمت إعادة جدولة إرسال الدعوة إلى ${res.data.email} (${deliveryStatusLabel(res.data.deliveryStatus, true)}).`
          : `Invitation resent to ${res.data.email} (${deliveryStatusLabel(res.data.deliveryStatus, false)}).`,
      );
      await load();
    } catch (err) {
      setInviteError(
        providerError(
          err,
          ar ? "تعذر إعادة إرسال الدعوة" : "Could not resend invitation",
        ),
      );
    } finally {
      setResendingId(null);
    }
  };

  const renderGrantSummary = (
    grants?: ServiceGrant[],
    categories?: string[],
  ) => {
    if (Array.isArray(grants) && grants.length > 0) {
      return grants
        .map(
          (g) =>
            `${getBilingualCategoryLabel(g.category, g.category, ar)}: ${getBilingualServiceLabel(g.category, g.service, settings.customServices, ar)}`,
        )
        .join("، ");
    }
    if (Array.isArray(categories) && categories.length > 0) {
      return categories
        .map((c) => getBilingualCategoryLabel(c, c, ar))
        .join("، ");
    }
    return "—";
  };

  return (
    <div
      className="mx-auto max-w-6xl space-y-6 p-4 text-foreground sm:p-6"
      dir={ar ? "rtl" : "ltr"}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {ar
            ? "إدارة مزودي الخدمات والموثقين"
            : "Providers and notaries"}
        </h1>
        <Link
          href="/service-providers"
          className="inline-flex min-h-11 items-center underline text-sm"
        >
          {ar ? "فتح بوابة المزودين" : "Open provider portal"}
        </Link>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}

      {/* Email Invitation Section */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">
            {ar
              ? "دعوة مزود خدمة عبر البريد الإلكتروني"
              : "Invite Provider by Email"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {ar
              ? "أرسل دعوة رسمية عبر البريد الإلكتروني مع تحديد الوجهة والخدمات المقترحة. يتطلب تفعيل المزود مراجعة الإدارة وتوثيق نفاذ."
              : "Send an email invitation with a target destination and optional proposed services. All applications still require admin review and Nafath verification."}
          </p>
        </div>

        <form onSubmit={sendInvitation} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-semibold">
                {ar ? "البريد الإلكتروني للمدعو" : "Recipient Email"} *
              </span>
              <input
                required
                type="email"
                dir="ltr"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="provider@example.com"
                className="min-h-11 w-full rounded-lg border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-semibold">
                {ar ? "الوجهة / القسم" : "Destination"} *
              </span>
              <select
                value={inviteDestination}
                onChange={(e) => {
                  const dest = e.target.value as ProviderDestination;
                  setInviteDestination(dest);
                  if (dest !== "services") setInviteServices([]);
                }}
                className="min-h-11 w-full rounded-lg border bg-background px-3 py-2"
              >
                <option value="services">
                  {providerDestinationLabel("services", ar)}
                </option>
                <option value="marketing">
                  {providerDestinationLabel("marketing", ar)}
                </option>
                <option value="legal">
                  {providerDestinationLabel("legal", ar)}
                </option>
              </select>
            </label>
          </div>

          {inviteDestination === "services" && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">
                {ar
                  ? "خدمات عامة مقترحة (اختياري — تُعتمد نهائياً أثناء المراجعة)"
                  : "Proposed general services (optional — finalized during review)"}
              </legend>
              <ServiceGrantPicker
                excludeDepartmentCategories
                selected={inviteServices}
                onChange={setInviteServices}
                idPrefix="admin-invite"
              />
            </fieldset>
          )}

          {inviteError && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
            >
              {inviteError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={sendingInvite || !inviteEmail.trim()}>
              {sendingInvite
                ? ar
                  ? "جارٍ إرسال الدعوة…"
                  : "Sending invitation…"
                : ar
                  ? "إرسال الدعوة بالبريد"
                  : "Send Email Invitation"}
            </Button>
          </div>
        </form>

        {/* Invitation Delivery History */}
        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              {ar ? "سجل إرسال الدعوات" : "Invitation Delivery History"}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void load()}
            >
              {ar ? "تحديث" : "Refresh"}
            </Button>
          </div>

          {!invitations.length ? (
            <p className="text-sm text-muted-foreground">
              {ar
                ? "لا توجد دعوات بريدية مرسلة حتى الآن."
                : "No email invitations sent yet."}
            </p>
          ) : (
            <div className="space-y-2">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/60 p-3 text-sm"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold" dir="ltr">
                        {inv.email}
                      </span>
                      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-medium">
                        {providerDestinationLabel(inv.destination, ar)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${deliveryStatusBadgeClass(inv.deliveryStatus)}`}
                      >
                        {deliveryStatusLabel(inv.deliveryStatus, ar)}
                      </span>
                      {inv.acceptedAt && (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          {ar ? "مقبولة" : "Accepted"}
                        </span>
                      )}
                    </div>
                    {inv.requestedServices && inv.requestedServices.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {ar ? "الخدمات المقترحة:" : "Proposed services:"}{" "}
                        {renderGrantSummary(inv.requestedServices)}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {ar ? "تنتهي الصلاحية:" : "Expires:"}{" "}
                      <span dir="ltr">
                        {new Date(inv.expiresAt).toLocaleString(
                          ar ? "ar-SA" : "en-US",
                        )}
                      </span>
                      {inv.lastError ? ` · ${inv.lastError}` : ""}
                    </p>
                  </div>

                  {!inv.acceptedAt && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resendingId === inv.id || busy}
                      onClick={() => void resendInvitation(inv.id)}
                    >
                      {resendingId === inv.id
                        ? ar
                          ? "جارٍ إعادة الإرسال…"
                          : "Resending…"
                        : ar
                          ? "إعادة إرسال"
                          : "Resend"}
                    </Button>
                  )}
                </div>
              ))}
              {invTotal > 30 && (
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={invPage <= 1 || loading}
                    onClick={() => setInvPage((p) => Math.max(1, p - 1))}
                  >
                    {ar ? "السابق" : "Previous"}
                  </Button>
                  <span className="text-xs">{invPage}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={invPage * 30 >= invTotal || loading}
                    onClick={() => setInvPage((p) => p + 1)}
                  >
                    {ar ? "التالي" : "Next"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <ProviderSpecializationsEditor />
      <ProviderRegistrationFieldsEditor />

      {/* Global Commission Default & Notary Platform Controls */}
      <form
        onSubmit={saveControls}
        className="space-y-4 rounded-xl border border-border bg-card p-5"
      >
        <h2 className="text-lg font-bold">
          {ar
            ? "العمولة الافتراضية للعروض وضوابط الموثق"
            : "Global Proposal Commission & Notary Controls"}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-border bg-background/50 p-4">
            <label className="block space-y-2 text-sm">
              <span className="font-semibold">
                {ar
                  ? "نسبة عمولة المنصة الافتراضية لكل عرض (%)"
                  : "Default Per-Proposal Platform Commission (%)"}
              </span>
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="min-h-11 w-full rounded-lg border bg-background px-3 py-2"
                value={defaultCommissionPercent}
                onChange={(e) => setDefaultCommissionPercent(e.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              {ar
                ? "تبدأ المنصة بنسبة 0% افتراضياً. تُطبق على المزودين الذين لم يُحدد لهم تجاوز خاص، وتنفصل عن رسوم التفعيل لمرة واحدة."
                : "Defaults to 0%. Applies to proposals without a provider-specific override, separate from one-time onboarding activation fees."}
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-background/50 p-4">
            <label className="block space-y-2 text-sm">
              <span className="font-semibold">
                {ar
                  ? "رسوم طلب الموثق (بالريال)"
                  : "Notary Request Platform Fee (SAR)"}
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className="min-h-11 w-full rounded-lg border bg-background px-3 py-2"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              {ar
                ? "هذه رسوم للمنصة. تظهر في فاتورة المالك بعد اعتماد عرض الموثق."
                : "Platform fee invoiced to the owner after an offer is accepted."}
            </p>
            <label className="flex items-center gap-2 pt-1 text-sm">
              <input
                type="checkbox"
                checked={onlineAllCities}
                onChange={(e) => setOnlineAllCities(e.target.checked)}
              />
              <span>
                {ar
                  ? "السماح للموثق بخدمة أونلاين لكل المدن؛ الحضوري لنفس المدينة دائماً"
                  : "Allow online notary services across cities; in-person stays within the same city"}
              </span>
            </label>
          </div>
        </div>

        <Button type="submit" disabled={busy || loading}>
          {ar ? "حفظ الإعدادات" : "Save settings"}
        </Button>
      </form>

      {/* Applications List */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">
          {ar ? "طلبات المزودين" : "Provider applications"}
        </h2>
        {loading && <p role="status">{ar ? "جارٍ التحميل…" : "Loading…"}</p>}
        {!loading && !items.length && !error && (
          <p className="text-muted-foreground">
            {ar ? "لا توجد طلبات حتى الآن." : "No applications yet."}
          </p>
        )}
        {items.map((user) => {
          const p = user.providerProfile;
          const actState = resolveEffectiveActivationState(p);
          const effDest = resolveEffectiveDestination(p) || "services";
          const commissionSummary =
            typeof p.effectiveCommissionPercent === "number" &&
            Number.isFinite(p.effectiveCommissionPercent)
              ? `${p.effectiveCommissionPercent}%`
              : p.agreementType === "fixed"
                ? `${p.agreementValue ?? 0} ${ar ? "ر.س (ثابت)" : "SAR (fixed)"}`
                : p.agreementValue !== undefined && p.agreementValue !== null
                  ? `${p.agreementValue}%`
                  : `${defaultCommissionPercent}% (${ar ? "افتراضي" : "default"})`;

          return (
            <article
              key={user.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">
                    {[user.firstName, user.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                      user.email ||
                      user.id}
                  </h3>
                  {actState && (
                    <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold">
                      {providerActivationStateLabel(actState, ar)}
                    </span>
                  )}
                  <span className="rounded-full border border-border px-2.5 py-0.5 text-xs">
                    {providerDestinationLabel(effDest, ar)}
                    {p.kind === "notary"
                      ? ar
                        ? " · موثق"
                        : " · Notary"
                      : ""}
                  </span>
                  {p.source && (
                    <span className="text-xs text-muted-foreground">
                      {p.source === "invitation"
                        ? ar
                          ? "بدعوة"
                          : "Invited"
                        : ar
                          ? "تقديم عام"
                          : "Public"}
                    </span>
                  )}
                </div>

                <p className="text-sm text-muted-foreground">
                  {p.city} ·{" "}
                  {p.deliveryModes?.map((m) => deliveryLabel(m, ar)).join("، ")}
                  {" · "}
                  {ar ? "العمولة:" : "Commission:"} {commissionSummary}
                </p>

                <p className="text-xs text-muted-foreground">
                  <strong>{ar ? "المطلوب:" : "Requested:"}</strong>{" "}
                  {renderGrantSummary(p.requestedServices, p.requestedCategories)}
                  {" · "}
                  <strong>{ar ? "المعتمد:" : "Granted:"}</strong>{" "}
                  {renderGrantSummary(p.services, p.categories)}
                </p>

                {(typeof p.activationFee === "number" && p.activationFee > 0) ||
                p.activationInvoiceId ? (
                  <p className="text-xs">
                    {ar ? "رسوم التفعيل:" : "Activation fee:"}{" "}
                    <strong>{p.activationFee ?? 0} {ar ? "ر.س" : "SAR"}</strong>
                    {" · "}
                    {p.activationPaidAt
                      ? ar
                        ? "مدفوعة"
                        : "Paid"
                      : ar
                        ? "بانتظار السداد"
                        : "Unpaid"}
                    {p.activationInvoiceId && (
                      <>
                        {" · "}
                        <Link
                          href="/wallet?tab=invoices"
                          className="underline text-primary"
                        >
                          {ar ? "شاشة الفواتير" : "Wallet invoices"}
                        </Link>
                      </>
                    )}
                  </p>
                ) : null}

                {p.specializationTitle && (
                  <p className="text-sm">{p.specializationTitle}</p>
                )}
                <dl className="text-sm">
                  {p.registrationFields?.map((field) => (
                    <div key={field.id}>
                      <dt className="font-semibold">{field.label}</dt>
                      <dd>{p.registrationAnswers?.[field.id] || "—"}</dd>
                    </div>
                  ))}
                </dl>
                <Link
                  href={`/admin/users/${user.id}`}
                  className="text-sm underline"
                >
                  {ar ? "ملف المستخدم" : "User profile"}
                </Link>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="self-center text-sm">
                  {p.archivedAt
                    ? ar
                      ? "مؤرشف"
                      : "Archived"
                    : user.isActive === false
                      ? ar
                        ? "الحساب مقيّد"
                        : "Account restricted"
                      : ar
                        ? "الحساب فعّال"
                        : "Account active"}
                </span>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void accountAction(
                      user,
                      user.isActive === false ? "activate" : "restrict",
                    )
                  }
                >
                  {user.isActive === false
                    ? ar
                      ? "تفعيل الحساب"
                      : "Activate account"
                    : ar
                      ? "تقييد الحساب"
                      : "Restrict account"}
                </Button>
                {!p.archivedAt && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void accountAction(user, "archive")}
                  >
                    {ar ? "أرشفة الحساب" : "Archive account"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    setNoticeTarget(user.id);
                    setNoticeText("");
                  }}
                >
                  {ar ? "إشعار المزود" : "Notify provider"}
                </Button>
                <Button variant="outline" onClick={() => open(user)}>
                  {ar
                    ? "مراجعة والصلاحيات والتسعير"
                    : "Review, grants and pricing"}
                </Button>
              </div>
            </article>
          );
        })}
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            {ar ? "السابق" : "Previous"}
          </Button>
          <span>{page}</span>
          <Button
            variant="outline"
            disabled={page * 30 >= total || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            {ar ? "التالي" : "Next"}
          </Button>
          <Button variant="outline" disabled={loading} onClick={() => void load()}>
            {ar ? "تحديث" : "Refresh"}
          </Button>
        </div>
      </section>

      {noticeTarget && (
        <form
          className="space-y-3 rounded-xl border bg-card p-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            try {
              await providerApi.notice(noticeTarget, noticeText);
              setNoticeTarget(null);
              setNotice(
                ar
                  ? "تم حفظ الإشعار في حساب المزود"
                  : "Notification delivered to provider account",
              );
            } catch (err) {
              setError(
                providerError(
                  err,
                  ar ? "تعذر إرسال الإشعار" : "Could not send notification",
                ),
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            {ar ? "نص الإشعار" : "Notification text"}
            <textarea
              required
              maxLength={2000}
              value={noticeText}
              onChange={(e) => setNoticeText(e.target.value)}
              className="mt-2 w-full rounded-lg border bg-background p-3"
            />
          </label>
          <div className="flex gap-2">
            <Button disabled={busy || !noticeText.trim()}>
              {ar ? "إرسال الإشعار" : "Send notification"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setNoticeTarget(null)}
            >
              {ar ? "إلغاء" : "Cancel"}
            </Button>
          </div>
        </form>
      )}

      {/* Extended Review Dialog */}
      <Dialog
        open={!!selected}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelected(null);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          dir={ar ? "rtl" : "ltr"}
        >
          <DialogHeader className="px-5 pt-5 pr-16">
            <DialogTitle className="text-foreground">
              {ar ? "مراجعة ملف المزود والصلاحيات" : "Review Provider & Grants"}
            </DialogTitle>
            <DialogDescription className="dark:text-slate-300">
              {[selected?.firstName, selected?.lastName]
                .filter(Boolean)
                .join(" ") ||
                selected?.email ||
                selected?.id}{" "}
              · {selected?.providerProfile.city}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={review} className="space-y-4 p-5">
            {/* Application Snapshot: Source & Requested */}
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <p>
                <strong>{ar ? "المصدر:" : "Source:"}</strong>{" "}
                {selected?.providerProfile.source === "invitation"
                  ? ar
                    ? "دعوة بريدية"
                    : "Invitation"
                  : ar
                    ? "طلب عام"
                    : "Public"}
                {" · "}
                <strong>{ar ? "الوجهة المطلوبة:" : "Requested destination:"}</strong>{" "}
                {providerDestinationLabel(
                  resolveEffectiveDestination(selected?.providerProfile) ||
                    "services",
                  ar,
                )}
                {selected?.providerProfile.kind === "notary"
                  ? ar
                    ? " (موثق)"
                    : " (Notary)"
                  : ""}
              </p>
              <p>
                <strong>{ar ? "الخدمات المطلوبة:" : "Requested services:"}</strong>{" "}
                {renderGrantSummary(
                  selected?.providerProfile.requestedServices,
                  selected?.providerProfile.requestedCategories,
                )}
              </p>
              <p>
                {selected?.providerProfile.deliveryModes
                  .map((m) => deliveryLabel(m, ar))
                  .join("، ")}{" "}
                · {ar ? "ترخيص:" : "License:"}{" "}
                {selected?.providerProfile.licenseNumber || "—"}
              </p>
              <p>
                {ar ? "إصدار الترخيص:" : "License issued:"}{" "}
                {formatLicenseDate(
                  selected?.providerProfile.licenseIssueDate,
                  ar,
                )}{" "}
                · {ar ? "انتهاء الترخيص:" : "License expiry:"}{" "}
                {formatLicenseDate(
                  selected?.providerProfile.licenseExpiryDate,
                  ar,
                )}
              </p>
              {selected?.providerProfile.notes && (
                <p>{selected.providerProfile.notes}</p>
              )}
              {selected?.providerProfile.licenseDocument && (
                <a
                  className="inline-block font-semibold underline"
                  href={selected.providerProfile.licenseDocument}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {ar ? "فتح مستند الترخيص" : "Open license document"}
                </a>
              )}
            </div>

            {licenseBlocked && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                {ar
                  ? "الترخيص منتهي أو تواريخه غير صالحة. يلزم تحديثه قبل الاعتماد."
                  : "The license has expired or its dates are invalid. Update it before approval."}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-2 text-sm">
                <span className="font-semibold">
                  {ar ? "قرار المراجعة" : "Review Decision"}
                </span>
                <select
                  className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as ProviderProfile["status"])
                  }
                >
                  <option value="approved">
                    {ar ? "موافقة (مع مراعاة نفاذ والسداد)" : "Approved (gated by Nafath & payment)"}
                  </option>
                  <option value="rejected">{ar ? "مرفوض" : "Rejected"}</option>
                  <option value="suspended">{ar ? "معلق" : "Suspended"}</option>
                </select>
              </label>

              <label className="block space-y-2 text-sm">
                <span className="font-semibold">
                  {ar ? "القسم / الوجهة المعتمدة" : "Granted Destination"}
                </span>
                <select
                  className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                  value={reviewDestination}
                  onChange={(e) => {
                    const nextDest = e.target.value as ProviderDestination;
                    setReviewDestination(nextDest);
                  }}
                >
                  <option value="services">
                    {providerDestinationLabel("services", ar)}
                  </option>
                  <option value="marketing">
                    {providerDestinationLabel("marketing", ar)}
                  </option>
                  <option value="legal">
                    {providerDestinationLabel("legal", ar)}
                  </option>
                </select>
              </label>
            </div>

            {status === "approved" && (
              <>
                {reviewDestination === "services" ? (
                  <fieldset className="space-y-3">
                    <legend className="text-sm font-semibold">
                      {ar
                        ? "الخدمات المعتمدة لتقديم العروض (اختر خدمة أو أكثر)"
                        : "Granted General Services (select one or more)"}
                    </legend>
                    <ServiceGrantPicker
                      excludeDepartmentCategories
                      selected={grantedServices}
                      onChange={setGrantedServices}
                      idPrefix="admin-review"
                    />
                    {selected?.providerProfile.onboardingVersion !== 2 &&
                      legacyCategories.length > 0 &&
                      grantedServices.length === 0 && (
                        <details className="rounded-lg border border-border p-3 text-sm">
                          <summary className="cursor-pointer font-semibold">
                            {ar
                              ? "صلاحيات الأقسام القديمة المحفوظة (للتوافق)"
                              : "Preserved Legacy Category Grants"}
                          </summary>
                          <div className="mt-3">
                            <ServiceCategoryTree
                              manageServices
                              selected={legacyCategories}
                              onChange={setLegacyCategories}
                            />
                          </div>
                        </details>
                      )}
                  </fieldset>
                ) : (
                  <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                    {reviewDestination === "marketing"
                      ? ar
                        ? "سيعمل المزود ضمن مساحة مزودي التسويق (/marketing/providers) بدون صلاحيات موظفي الإدارة."
                        : "Provider will work in Marketing Providers (/marketing/providers) without staff admin permissions."
                      : ar
                        ? "سيعمل المزود ضمن مساحة مزودي القانونية (/services/legal/providers)؛ يحتفظ الموثقون بصلاحية التوثيق."
                        : "Provider will work in Legal Providers (/services/legal/providers); notaries retain documentation access."}
                  </p>
                )}

                {/* Per-Proposal Commission Section */}
                <div className="space-y-3 rounded-lg border border-border p-4">
                  <h3 className="text-sm font-bold">
                    {ar
                      ? "عمولة المنصة لكل عرض (منفصلة عن رسوم التفعيل)"
                      : "Per-Proposal Commission (separate from activation fee)"}
                  </h3>
                  <label className="block space-y-2 text-sm">
                    <span>{ar ? "نوع الاتفاق" : "Agreement Type"}</span>
                    <select
                      className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                      value={agreementType}
                      onChange={(e) => {
                        const nextType = e.target.value as
                          | "fixed"
                          | "percentage";
                        setAgreementType(nextType);
                        if (nextType === "fixed") {
                          setUseGlobalCommissionDefault(false);
                        }
                      }}
                    >
                      <option value="percentage">
                        {ar
                          ? "نسبة مئوية من قيمة العرض"
                          : "Percentage of offer amount"}
                      </option>
                      <option value="fixed">
                        {ar
                          ? "مبلغ ثابت لكل عرض (سابق/تقليدي)"
                          : "Fixed amount per offer (legacy)"}
                      </option>
                    </select>
                  </label>

                  {agreementType === "percentage" ? (
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={useGlobalCommissionDefault}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setUseGlobalCommissionDefault(checked);
                            if (checked) setValue("");
                          }}
                        />
                        <span>
                          {ar
                            ? `استخدام النسبة الافتراضية للمنصة (${defaultCommissionPercent}%)`
                            : `Use platform global default (${defaultCommissionPercent}%)`}
                        </span>
                      </label>
                      {!useGlobalCommissionDefault && (
                        <label className="block space-y-1 text-sm">
                          <span>
                            {ar
                              ? "نسبة تجاوز خاصة بالمزود (%)"
                              : "Provider Override Percentage (%)"}
                          </span>
                          <input
                            required
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                          />
                        </label>
                      )}
                    </div>
                  ) : (
                    <label className="block space-y-1 text-sm">
                      <span>{ar ? "المبلغ الثابت بالريال" : "Fixed Amount (SAR)"}</span>
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 text-sm">
                      <span>{ar ? "أقل قيمة عرض" : "Minimum offer"}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                        value={min}
                        onChange={(e) => setMin(e.target.value)}
                      />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span>{ar ? "أعلى قيمة عرض" : "Maximum offer"}</span>
                      <input
                        type="number"
                        min={min ? Math.max(0.01, Number(min)) : 0.01}
                        step="0.01"
                        className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                        value={max}
                        onChange={(e) => setMax(e.target.value)}
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* One-time Onboarding Activation Fee & Invoice */}
            <div className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  {ar
                    ? "رسوم التفعيل لمرة واحدة (تُحجب الخدمة حتى السداد)"
                    : "One-Time Activation Fee (gates activation until paid)"}
                </h3>
                {selected?.providerProfile.activationInvoiceId && (
                  <Link
                    href="/wallet?tab=invoices"
                    className="text-xs font-semibold underline text-primary"
                  >
                    {ar ? "رابط الفواتير في المحفظة" : "Wallet Invoices Link"}
                  </Link>
                )}
              </div>

              {selected?.providerProfile.activationPaidAt ? (
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {ar
                    ? `تم سداد رسوم التفعيل (${selected.providerProfile.activationFee ?? 0} ر.س) في ${new Date(selected.providerProfile.activationPaidAt).toLocaleString("ar-SA")}.`
                    : `Activation fee (${selected.providerProfile.activationFee ?? 0} SAR) paid on ${new Date(selected.providerProfile.activationPaidAt).toLocaleString("en-US")}.`}
                </p>
              ) : (
                <>
                  <label className="block space-y-1 text-sm">
                    <span>
                      {ar
                        ? "رسوم التفعيل عند حفظ المراجعة (ريال — 0 لإلغاء فاتورة غير مدفوعة)"
                        : "Activation fee on review save (SAR — 0 waives unpaid fee)"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="min-h-11 w-full rounded-lg border bg-background p-2.5"
                      value={activationFeeInput}
                      onChange={(e) => setActivationFeeInput(e.target.value)}
                      placeholder={ar ? "اختياري (مثال: 500)" : "Optional (e.g. 500)"}
                    />
                  </label>

                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {ar
                        ? "أو إصدار / استبدال فاتورة تفعيل مستقلة مباشرة (بدون اعتماد تلقائي):"
                        : "Or issue / replace a standalone activation invoice directly (does not approve by itself):"}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="min-h-11 rounded-lg border bg-background p-2.5 text-sm"
                        value={standaloneInvoiceAmount}
                        onChange={(e) =>
                          setStandaloneInvoiceAmount(e.target.value)
                        }
                        placeholder={ar ? "المبلغ بالريال" : "Amount (SAR)"}
                      />
                      <input
                        type="text"
                        maxLength={200}
                        className="min-h-11 rounded-lg border bg-background p-2.5 text-sm"
                        value={standaloneInvoiceDesc}
                        onChange={(e) =>
                          setStandaloneInvoiceDesc(e.target.value)
                        }
                        placeholder={
                          ar ? "وصف الفاتورة (اختياري)" : "Description (optional)"
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        issuingInvoice ||
                        busy ||
                        !standaloneInvoiceAmount ||
                        Number(standaloneInvoiceAmount) <= 0
                      }
                      onClick={() => void issueStandaloneActivationInvoice()}
                    >
                      {issuingInvoice
                        ? ar
                          ? "جارٍ إصدار الفاتورة…"
                          : "Issuing invoice…"
                        : ar
                          ? "إصدار / تحديث فاتورة التفعيل"
                          : "Issue / Replace Activation Invoice"}
                    </Button>
                  </div>
                </>
              )}
            </div>

            <label className="block space-y-2 text-sm">
              <span className="font-semibold">
                {ar
                  ? "ملاحظة / سبب الرفض أو التعليق"
                  : "Review note / reason"}
              </span>
              <textarea
                required={status !== "approved"}
                maxLength={2000}
                className="w-full rounded-lg border bg-background p-3"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={
                busy ||
                issuingInvoice ||
                (status === "approved" && licenseBlocked)
              }
            >
              {ar ? "حفظ القرار" : "Save review"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
