"use client";

import { Lock } from "lucide-react";
import {
  deliveryLabel,
  type ProviderOpportunity,
  type ProviderProfile,
} from "@/lib/providers";
import { isOpportunityActionable } from "@/lib/redesign-chat02-provider-helpers";
import styles from "@/app/service-providers/provider-registration.module.css";

function formatSar(value: number, ar: boolean): string {
  return value.toLocaleString(ar ? "ar-SA" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProviderOpportunityCard({
  item,
  profile,
  licenseBlocked,
  isPageLoading,
  isBusy,
  ar,
  showFullDescription = false,
  onSelect,
}: {
  item: ProviderOpportunity;
  profile: ProviderProfile | null;
  licenseBlocked: boolean;
  isPageLoading: boolean;
  isBusy: boolean;
  ar: boolean;
  showFullDescription?: boolean;
  onSelect: (item: ProviderOpportunity) => void;
}) {
  const hasSubmitted = !!item.ownOffer;
  const grantBlocked = !hasSubmitted && item.canOffer === false;
  const canOffer = isOpportunityActionable({
    item,
    profile,
    licenseBlocked,
    isPageLoading,
    isBusy,
  });
  const sarUnit = ar ? "ر.س" : "SAR";
  const selection = item.metadata?.providerSelection;
  const isAssignedToMe =
    !!selection &&
    !!item.ownOffer &&
    selection.providerId === item.ownOffer.providerId;

  return (
    <article
      className={`${styles.opportunityCard} ${hasSubmitted ? styles.opportunityCardSubmitted : ""}`}
    >
      <div className={`${styles.oppMeta} flex-1 min-w-0`}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={styles.oppTitle}>{item.serviceType}</h3>
          {isAssignedToMe && (
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              {ar ? "تم ترسية الطلب عليك" : "Assigned to you"}
            </span>
          )}
        </div>
        <p className={styles.oppLocation}>
          {item.city}
          {item.district ? ` · ${item.district}` : ""}
          {item.quantity > 1
            ? ` · ${ar ? `الكمية: ${item.quantity}` : `Qty: ${item.quantity}`}`
            : ""}
        </p>
        {item.description && (
          <p className={`mt-1 text-sm text-[var(--pr-ink-secondary)] ${showFullDescription ? "whitespace-pre-wrap break-words" : "line-clamp-3"}`}>
            {item.description}
          </p>
        )}

        {item.ownOffer && (
          <div className="mt-2 space-y-1 rounded-lg border border-[var(--pr-gold-border)] bg-[var(--pr-surface)] p-2.5 text-xs">
            <p className={styles.oppSubmittedInfo}>
              {ar ? "عرضك المقدم:" : "Your submitted offer:"}{" "}
              {formatSar(item.ownOffer.amount, ar)} {sarUnit} ·{" "}
              {deliveryLabel(item.ownOffer.deliveryMode, ar)}
            </p>
            {(item.ownOffer.commissionPercent !== undefined &&
              item.ownOffer.commissionPercent !== null) ||
            (item.ownOffer.commission !== undefined &&
              item.ownOffer.commission !== null) ||
            (item.ownOffer.netEarnings !== undefined &&
              item.ownOffer.netEarnings !== null) ? (
              <p className="text-[var(--pr-muted)] tabular-nums">
                {item.ownOffer.commissionPercent !== undefined &&
                  item.ownOffer.commissionPercent !== null && (
                    <>
                      {ar ? "نسبة المنصة:" : "Platform %:"}{" "}
                      {item.ownOffer.commissionPercent}%{" · "}
                    </>
                  )}
                {item.ownOffer.commission !== undefined &&
                  item.ownOffer.commission !== null && (
                    <>
                      {ar ? "رسوم المنصة:" : "Platform fee:"}{" "}
                      {formatSar(item.ownOffer.commission, ar)} {sarUnit}
                      {" · "}
                    </>
                  )}
                {item.ownOffer.netEarnings !== undefined &&
                  item.ownOffer.netEarnings !== null && (
                    <strong className="text-[var(--pr-ink)]">
                      {ar ? "صافي أرباحك:" : "Net earnings:"}{" "}
                      {formatSar(item.ownOffer.netEarnings, ar)} {sarUnit}
                    </strong>
                  )}
              </p>
            ) : null}
            {item.ownOffer.note && (
              <p className="text-[var(--pr-ink-secondary)]">
                {ar ? "وصف العمل:" : "Work approach:"} {item.ownOffer.note}
              </p>
            )}
          </div>
        )}

        {grantBlocked && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pr-muted)]">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {ar
                ? "للاستعراض فقط — هذه الخدمة غير مشمولة ضمن صلاحيات ملفك المعتمدة."
                : "Browse only — this service is outside your approved grant eligibility."}
            </span>
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={!canOffer}
        onClick={() => onSelect(item)}
        className={
          hasSubmitted || grantBlocked
            ? styles.secondaryBtn
            : styles.primaryBtn
        }
      >
        {hasSubmitted
          ? ar
            ? "تم تقديم العرض"
            : "Offer submitted"
          : grantBlocked
            ? ar
              ? "غير مشمول بصلاحياتك"
              : "Not eligible"
            : ar
              ? "تقديم عرض سعر"
              : "Submit offer"}
      </button>
    </article>
  );
}
