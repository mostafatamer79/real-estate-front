"use client";

import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import {
  formatLicenseDate,
  licenseDatesError,
  providerLicenseExpired,
} from "@/lib/provider-license-dates";
import {
  providerActivationStateLabel,
  providerDestinationLabel,
  type ProviderActivationState,
  type ProviderProfile,
} from "@/lib/providers";
import { useSettings } from "@/context/SettingsContext";
import {
  getBilingualCategoryLabel,
  getBilingualServiceLabel,
} from "@/lib/service-catalog";
import {
  resolveEffectiveActivationState,
  resolveEffectiveDestination,
} from "@/lib/redesign-chat02-provider-helpers";
import styles from "@/app/service-providers/provider-registration.module.css";

export default function ProviderStatusBanner({
  profile,
  nafathVerifiedAt,
  ar,
  onRefresh,
  showProgression = true,
}: {
  profile: ProviderProfile | null;
  nafathVerifiedAt?: string | null;
  ar: boolean;
  onRefresh?: () => void;
  showProgression?: boolean;
}) {
  const { settings } = useSettings();
  const activationState: ProviderActivationState | null =
    resolveEffectiveActivationState(profile);
  const destination = resolveEffectiveDestination(profile);
  const isIdentityVerified = Boolean(
    profile?.identityVerified || nafathVerifiedAt,
  );
  const hasFee =
    typeof profile?.activationFee === "number" && profile.activationFee > 0;
  const isPaid = Boolean(profile?.activationPaidAt);
  const licenseBlocked =
    !!profile &&
    (!!licenseDatesError(profile, ar) || providerLicenseExpired(profile));

  const reviewApproved =
    activationState === "identity_required" ||
    activationState === "payment_required" ||
    activationState === "active";

  const statusCardClass =
    activationState === "active"
      ? styles.statusCardApproved
      : activationState === "rejected"
        ? styles.statusCardRejected
        : activationState === "suspended"
          ? styles.statusCardSuspended
          : styles.statusCardPending;

  const stateExplanation = (() => {
    if (!activationState) return "";
    switch (activationState) {
      case "pending_review":
        return ar
          ? "تم استلام طلبك وهو قيد مراجعة الإدارة. إكمال توثيق نفاذ لا يفعّل الحساب تلقائياً قبل صدور موافقة الإدارة."
          : "Your profile is pending admin review. Completing Nafath does not auto-approve your account before an administrator reviews it.";
      case "identity_required":
        return ar
          ? "تمت موافقة الإدارة على طلبك. يرجى إكمال توثيق الهوية عبر نفاذ للمتابعة نحو التفعيل."
          : "Your application has been approved. Complete Nafath identity verification to proceed toward activation.";
      case "payment_required":
        return ar
          ? "تمت الموافقة على طلبك. يلزم سداد فاتورة رسوم التفعيل من المحفظة لتتمكن من تقديم العروض."
          : "Approved — awaiting payment of the activation invoice in your wallet before you can submit offers.";
      case "rejected":
        return ar
          ? "تم رفض الطلب. راجع سبب الرفض أدناه، ويمكن للإدارة إعادة فتح الطلب عند الحاجة."
          : "Your application was rejected. Review the reason below; an administrator can reopen the application if needed.";
      case "suspended":
        return ar
          ? "تم تعليق حساب المزود مؤقتاً. لا يمكنك تقديم عروض جديدة خلال فترة التعليق."
          : "Your provider account is suspended. Submitting new offers is disabled while suspended.";
      case "active":
        return ar
          ? "حساب المزود مفعّل بالكامل وفق الصلاحيات والاتفاق المالي المعتمد."
          : "Your provider account is active under your approved grants and terms.";
    }
  })();

  return (
    <div className="space-y-4">
      {showProgression && (
        <div
          aria-label={ar ? "مراحل الاعتماد" : "Onboarding stages"}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div
            className={`${styles.stageItem} ${!profile ? styles.stageItemActive : ""}`}
          >
            <span className={styles.stageNumber}>1</span>
            <div className={styles.stageMeta}>
              <span className={styles.stageTitle}>
                {ar ? "إكمال الملف" : "Complete Profile"}
              </span>
              <span className={styles.stageDesc}>
                {profile
                  ? ar
                    ? "تم حفظ البيانات"
                    : "Submitted"
                  : ar
                    ? "المرحلة الحالية"
                    : "In progress"}
              </span>
            </div>
          </div>

          <div
            className={`${styles.stageItem} ${activationState === "pending_review" ? styles.stageItemActive : ""}`}
          >
            <span className={styles.stageNumber}>2</span>
            <div className={styles.stageMeta}>
              <span className={styles.stageTitle}>
                {ar ? "مراجعة الإدارة" : "Admin Review"}
              </span>
              <span className={styles.stageDesc}>
                {!profile
                  ? ar
                    ? "بعد إرسال الطلب"
                    : "After submission"
                  : reviewApproved
                    ? ar
                      ? "تمت الموافقة"
                      : "Approved"
                    : activationState === "rejected"
                      ? ar
                        ? "مرفوض"
                        : "Rejected"
                      : activationState === "suspended"
                        ? ar
                          ? "معلق"
                          : "Suspended"
                        : ar
                          ? "قيد المراجعة"
                          : "Pending review"}
              </span>
            </div>
          </div>

          <div
            className={`${styles.stageItem} ${activationState === "identity_required" ? styles.stageItemActive : ""}`}
          >
            <span className={styles.stageNumber}>3</span>
            <div className={styles.stageMeta}>
              <span className={styles.stageTitle}>
                {ar ? "توثيق نفاذ" : "Nafath Identity"}
              </span>
              <span className={styles.stageDesc}>
                {isIdentityVerified
                  ? ar
                    ? "تم التوثيق"
                    : "Verified"
                  : activationState === "identity_required"
                    ? ar
                      ? "مطلوب الآن"
                      : "Required now"
                    : ar
                      ? "مطلوب للتفعيل"
                      : "Required for activation"}
              </span>
            </div>
          </div>

          <div
            className={`${styles.stageItem} ${
              activationState === "payment_required" || activationState === "active"
                ? styles.stageItemActive
                : ""
            }`}
          >
            <span className={styles.stageNumber}>4</span>
            <div className={styles.stageMeta}>
              <span className={styles.stageTitle}>
                {ar ? "السداد والتفعيل" : "Payment & Active"}
              </span>
              <span className={styles.stageDesc}>
                {activationState === "active"
                  ? ar
                    ? "مفعّل ومتاح"
                    : "Active"
                  : activationState === "payment_required"
                    ? ar
                      ? "بانتظار سداد الفاتورة"
                      : "Awaiting payment"
                    : hasFee
                      ? isPaid
                        ? ar
                          ? "تم السداد"
                          : "Paid"
                        : ar
                          ? `رسوم: ${profile?.activationFee} ر.س`
                          : `Fee: ${profile?.activationFee} SAR`
                      : ar
                        ? "بعد استيفاء الشروط"
                        : "Upon approval"}
              </span>
            </div>
          </div>
        </div>
      )}

      {profile && activationState && (
        <section
          aria-label={
            ar ? "حالة الملف والاعتماد" : "Profile and activation status"
          }
          className={`${styles.statusCard} ${statusCardClass}`}
        >
          <div className={styles.statusHeader}>
            <div className="flex flex-wrap items-center gap-2">
              {activationState === "active" ? (
                <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
              ) : activationState === "rejected" ||
                activationState === "suspended" ? (
                <ShieldAlert className="size-5 text-rose-600 dark:text-rose-400" />
              ) : activationState === "payment_required" ? (
                <CreditCard className="size-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Clock className="size-5 text-amber-600 dark:text-amber-400" />
              )}
              <h2 className="text-base font-bold text-[var(--pr-ink)]">
                {ar ? "حالة التفعيل:" : "Activation Status:"}
              </h2>
              <span
                className={`${styles.statusBadge} ${
                  activationState === "active"
                    ? styles.alertBoxSuccess
                    : activationState === "rejected" ||
                        activationState === "suspended"
                      ? styles.alertBoxDanger
                      : styles.alertBoxPending
                }`}
              >
                {providerActivationStateLabel(activationState, ar)}
              </span>
              {destination && (
                <span className="rounded-full border border-[var(--pr-border)] bg-[var(--pr-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--pr-muted)]">
                  {providerDestinationLabel(destination, ar)}
                  {profile.kind === "notary"
                    ? ar
                      ? " · موثق"
                      : " · Notary"
                    : ""}
                </span>
              )}
            </div>
            {profile.licenseNumber && (
              <span className="text-xs font-mono text-[var(--pr-muted)]">
                {ar ? "رقم الترخيص:" : "License #:"} {profile.licenseNumber}
              </span>
            )}
          </div>

          <p className="text-sm text-[var(--pr-ink-secondary)]">
            {stateExplanation}
          </p>

          {(activationState === "payment_required" ||
            (hasFee && !isPaid && profile.activationInvoiceId)) && (
            <div
              role="status"
              className={`${styles.alertBox} ${styles.alertBoxPending} flex-wrap items-center justify-between`}
            >
              <div className="flex items-start gap-2.5">
                <CreditCard className="size-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {ar
                      ? `فاتورة رسوم التفعيل: ${profile.activationFee ?? 0} ر.س`
                      : `Activation fee invoice: ${profile.activationFee ?? 0} SAR`}
                  </p>
                  <p className="text-xs mt-0.5">
                    {ar
                      ? "سدد الفاتورة عبر بوابة الدفع أو رصيد المحفظة من شاشة الفواتير. يتم التفعيل تلقائياً بعد تأكيد السداد من الخادم."
                      : "Complete payment via gateway or wallet balance in Wallet Invoices. Activation updates automatically after server payment verification."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/wallet?tab=invoices" className={styles.primaryBtn}>
                  <ExternalLink className="size-4" />
                  <span>
                    {ar ? "دفع الفاتورة في المحفظة" : "Pay in Wallet Invoices"}
                  </span>
                </Link>
                {onRefresh && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    className={styles.secondaryBtn}
                  >
                    <RefreshCw className="size-3.5" />
                    <span>{ar ? "تحديث الحالة" : "Refresh status"}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {Array.isArray(profile.services) && profile.services.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--pr-muted)]">
                {ar ? "الخدمات المعتمدة في ملفك:" : "Approved service grants:"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {profile.services.map((grant) => (
                  <span
                    key={`${grant.category}-${grant.service}`}
                    className="rounded-lg border border-[var(--pr-border)] bg-[var(--pr-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--pr-ink)]"
                  >
                    {getBilingualCategoryLabel(grant.category, grant.category, ar)}
                    {" · "}
                    {getBilingualServiceLabel(
                      grant.category,
                      grant.service,
                      settings.customServices,
                      ar,
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className={styles.statusDatesGrid}>
            <div className={styles.dateBlock}>
              <span className={styles.dateLabel}>
                {ar ? "تاريخ إصدار الترخيص" : "License Issue Date"}
              </span>
              <span className={styles.dateValue}>
                {formatLicenseDate(profile.licenseIssueDate, ar)}
              </span>
            </div>
            <div className={styles.dateBlock}>
              <span className={styles.dateLabel}>
                {ar ? "تاريخ انتهاء الترخيص" : "License Expiry Date"}
              </span>
              <span className={styles.dateValue}>
                {formatLicenseDate(profile.licenseExpiryDate, ar)}
              </span>
            </div>
            {profile.licenseDocument && (
              <div className={styles.dateBlock}>
                <span className={styles.dateLabel}>
                  {ar ? "المستند المعتمد" : "Attached Document"}
                </span>
                <a
                  href={profile.licenseDocument}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pr-gold)] underline hover:text-[var(--pr-gold-deep)]"
                >
                  <ExternalLink className="size-3.5" />
                  <span>{ar ? "استعراض ملف الترخيص" : "View License File"}</span>
                </a>
              </div>
            )}
          </div>

          {licenseBlocked && (
            <div
              role="alert"
              className={`${styles.alertBox} ${styles.alertBoxDanger}`}
            >
              <AlertCircle className="size-5 shrink-0" />
              <span>
                {ar
                  ? "تواريخ الترخيص غير صالحة أو انتهت صلاحيته. يرجى التواصل مع الإدارة لتحديث الترخيص ومراجعته قبل تقديم عروض جديدة."
                  : "License dates are invalid or the license has expired. Contact the administrator to update and review the license before submitting new offers."}
              </span>
            </div>
          )}

          {profile.reviewNote && (
            <div className={styles.reviewNoteBlock}>
              <p className="text-xs font-bold text-[var(--pr-muted)] mb-1">
                {ar ? "ملاحظات فريق المراجعة والقرار:" : "Review Notes / Reason:"}
              </p>
              <p className="text-sm">{profile.reviewNote}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
