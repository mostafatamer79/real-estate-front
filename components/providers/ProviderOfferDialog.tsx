"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  deliveryLabel,
  type DeliveryMode,
  type ProviderOpportunity,
  type ProviderProfile,
} from "@/lib/providers";
import {
  calculateMaxOffer,
  calculateMinOffer,
  calculateOfferEarningsBreakdown,
  OFFER_NOTE_MAX_LENGTH,
  OFFER_NOTE_MIN_LENGTH,
} from "@/lib/redesign-chat02-provider-helpers";
import styles from "@/app/service-providers/provider-registration.module.css";

function formatSar(value: number, ar: boolean): string {
  return value.toLocaleString(ar ? "ar-SA" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProviderOfferDialog({
  selected,
  profile,
  amount,
  mode,
  offerNote,
  offerError,
  busy,
  submittingOffer,
  licenseBlocked,
  ar,
  onAmountChange,
  onModeChange,
  onNoteChange,
  onClose,
  onSubmit,
}: {
  selected: ProviderOpportunity | null;
  profile: ProviderProfile | null;
  amount: string;
  mode: DeliveryMode;
  offerNote: string;
  offerError: string;
  busy: boolean;
  submittingOffer: boolean;
  licenseBlocked: boolean;
  ar: boolean;
  onAmountChange: (value: string) => void;
  onModeChange: (value: DeliveryMode) => void;
  onNoteChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const minOfferValue = calculateMinOffer(profile);
  const maxOfferValue = calculateMaxOffer(profile);
  const numericAmount = Number(amount);
  const breakdown = calculateOfferEarningsBreakdown(numericAmount, profile);
  const trimmedNoteLen = offerNote.trim().length;
  const noteValid =
    trimmedNoteLen >= OFFER_NOTE_MIN_LENGTH &&
    trimmedNoteLen <= OFFER_NOTE_MAX_LENGTH;
  const sarUnit = ar ? "ر.س" : "SAR";

  return (
    <Dialog
      open={!!selected}
      onOpenChange={(open) => {
        if (!open && !submittingOffer) {
          onClose();
        }
      }}
    >
      <DialogContent
        dir={ar ? "rtl" : "ltr"}
        className={`${styles.dialogPortalTokens} max-h-[90dvh] flex flex-col p-0`}
      >
        <DialogHeader className={styles.dialogHeaderCustom}>
          <DialogTitle>
            {ar ? "تقديم عرض سعر للفرصة" : "Submit Opportunity Offer"}
          </DialogTitle>
          <DialogDescription>
            {selected?.serviceType} · {selected?.city}
            {selected?.district ? ` (${selected.district})` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className={styles.dialogScrollForm}>
          {offerError && (
            <div
              role="alert"
              className={`${styles.alertBox} ${styles.alertBoxDanger}`}
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{offerError}</span>
            </div>
          )}

          {/* Offer Amount */}
          <label className={styles.fieldLabel}>
            <span className={styles.fieldLabelSpan}>
              <span>
                {ar ? "قيمة العرض بالريال السعودي" : "Offer Amount (SAR)"}
              </span>
              <span className="text-xs text-[var(--pr-muted)]">
                {ar
                  ? `الحد الأدنى: ${minOfferValue} ر.س | الحد الأقصى: ${maxOfferValue || "غير محدد"} ر.س`
                  : `Min: ${minOfferValue} SAR | Max: ${maxOfferValue || "unspecified"} SAR`}
              </span>
            </span>
            <input
              required
              type="number"
              step="0.01"
              min={minOfferValue}
              max={maxOfferValue}
              className={styles.fieldInput}
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
              placeholder={ar ? "أدخل قيمة العرض" : "Enter amount"}
            />
          </label>

          {/* Live Financial Breakdown */}
          {breakdown && (
            <div
              aria-label={ar ? "ملخص الأرباح والعمولة" : "Earnings breakdown"}
              className="rounded-xl border border-[var(--pr-border)] bg-[var(--pr-surface-subtle)] p-3.5 space-y-2 text-sm"
            >
              <p className="text-xs font-bold text-[var(--pr-ink)]">
                {ar ? "تفصيل العرض وصافي الأرباح (تقديري)" : "Live Offer Breakdown (Preview)"}
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--pr-muted)]">
                  {ar ? "إجمالي العرض" : "Proposal total"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--pr-ink)]">
                  {formatSar(breakdown.totalSar, ar)} {sarUnit}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--pr-muted)]">
                  {ar ? "نسبة المنصة" : "Platform percentage"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--pr-ink)]">
                  {breakdown.commissionPercent !== null
                    ? `${breakdown.commissionPercent}%`
                    : ar
                      ? "مبلغ ثابت"
                      : "Fixed fee"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--pr-muted)]">
                  {ar ? "رسوم المنصة" : "Platform fee"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--pr-ink)]">
                  {formatSar(breakdown.platformFeeSar, ar)} {sarUnit}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--pr-border-subtle)] pt-2">
                <span className="font-bold text-[var(--pr-ink)]">
                  {ar ? "صافي أرباحك" : "Net earnings"}
                </span>
                <span className="font-bold tabular-nums text-[var(--pr-gold)]">
                  {formatSar(breakdown.netEarningsSar, ar)} {sarUnit}
                </span>
              </div>
              <p className="text-[11px] text-[var(--pr-muted)]">
                {ar
                  ? "الحساب المرجعي من الخادم يُعتمد ويُحفظ عند إرسال العرض."
                  : "Final values are calculated and stored by the backend on submission."}
              </p>
            </div>
          )}

          {/* Delivery Mode */}
          <label className={styles.fieldLabel}>
            <span className={styles.fieldLabelSpan}>
              <span>{ar ? "طريقة تقديم وتنفيذ الخدمة" : "Delivery Mode"}</span>
            </span>
            <select
              className={styles.fieldSelect}
              value={mode}
              onChange={(e) => onModeChange(e.target.value as DeliveryMode)}
            >
              {(
                selected?.availableDeliveryModes ??
                profile?.deliveryModes ?? ["online"]
              ).map((deliveryOption) => (
                <option key={deliveryOption} value={deliveryOption}>
                  {deliveryLabel(deliveryOption, ar)}
                </option>
              ))}
            </select>
          </label>

          {/* Required Work Approach / Description */}
          <label className={styles.fieldLabel}>
            <span className={styles.fieldLabelSpan}>
              <span>
                {ar
                  ? "وصف طريقة العمل والتنفيذ"
                  : "Work Approach & Description"}{" "}
                <span className="text-rose-500">*</span>
              </span>
              <span className="text-xs text-[var(--pr-muted)] tabular-nums">
                {trimmedNoteLen} / {OFFER_NOTE_MAX_LENGTH}{" "}
                {ar
                  ? `(الحد الأدنى ${OFFER_NOTE_MIN_LENGTH})`
                  : `(min ${OFFER_NOTE_MIN_LENGTH})`}
              </span>
            </span>
            <textarea
              required
              minLength={OFFER_NOTE_MIN_LENGTH}
              maxLength={OFFER_NOTE_MAX_LENGTH}
              className={styles.fieldTextarea}
              value={offerNote}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder={
                ar
                  ? "اشرح خطة العمل، المدة الزمنية المقترحة، ونطاق التنفيذ (10 أحرف على الأقل)…"
                  : "Describe your work approach, timeline, and scope (at least 10 characters)…"
              }
            />
          </label>

          {/* Modal Actions */}
          <div className={styles.dialogFooterCustom}>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={submittingOffer}
              onClick={onClose}
            >
              {ar ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={
                busy ||
                submittingOffer ||
                licenseBlocked ||
                !amount ||
                numericAmount <= 0 ||
                !noteValid
              }
              className={styles.primaryBtn}
            >
              {submittingOffer ? (
                <>
                  <RefreshCw className="size-4 animate-spin" />
                  <span>{ar ? "جارٍ إرسال العرض…" : "Sending offer…"}</span>
                </>
              ) : (
                <span>{ar ? "تأكيد وإرسال العرض" : "Confirm and Submit"}</span>
              )}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
