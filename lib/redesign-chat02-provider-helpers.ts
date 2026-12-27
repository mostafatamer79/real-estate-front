/**
 * lib/redesign-chat02-provider-helpers.ts
 * Pure business logic and calculation helpers for Provider Registration and Opportunities.
 * Scoped to chat02 ownership; imported directly by production and test suites.
 */

import type {
  DeliveryMode,
  ProviderActivationState,
  ProviderDestination,
  ProviderProfile,
  ProviderOpportunity,
  ProviderRegistrationField,
  ProviderSpecialization,
} from "@/lib/providers";
import { licenseDatesError, providerLicenseExpired } from "@/lib/provider-license-dates";
import { canAccessDepartment } from "@/lib/redesign-department-navigation";

function isDeptServiceCategory(categoryId: string | null | undefined): boolean {
  const id = String(categoryId || "").trim();
  return id === "legal" || id.startsWith("legal_") || id === "marketing" || id.startsWith("marketing_");
}

/**
 * Matches whether a dynamic registration field is enabled and applicable to the selected categories.
 * Follows hierarchical category matching (e.g. "legal" matches "legal_contracts").
 */
export function matchesFieldCategories(
  field: Pick<ProviderRegistrationField, "enabled" | "categories">,
  categories: string[],
): boolean {
  if (!field.enabled) return false;
  if (!field.categories || field.categories.length === 0) return true;
  return categories.some((category) =>
    field.categories.some(
      (root) =>
        category === root ||
        category.startsWith(`${root}_`) ||
        root.startsWith(`${category}_`),
    ),
  );
}

/**
 * Checks whether a specialization applies to the chosen categories.
 * An empty categories array on the specialization matches any category selection.
 */
export function matchesSpecialization(
  spec: Pick<ProviderSpecialization, "enabled" | "categories">,
  categories: string[],
): boolean {
  if (!spec.enabled) return false;
  if (!categories || categories.length === 0) return true;
  return categories.every(
    (category) =>
      !spec.categories.length ||
      spec.categories.some(
        (root) => category === root || category.startsWith(`${root}_`),
      ),
  );
}

/**
 * Calculates the absolute minimum offer floor.
 * Must respect:
 * 1. Default platform minimum floor (0.01 SAR)
 * 2. profile.minOffer if configured
 * 3. Fixed platform agreement fee (if agreementType is "fixed", offer must cover agreementValue)
 */
export function calculateMinOffer(
  profile?: Pick<ProviderProfile, "minOffer" | "agreementType" | "agreementValue"> | null,
): number {
  return Math.max(
    0.01,
    profile?.minOffer || 0,
    profile?.agreementType === "fixed" ? profile?.agreementValue || 0 : 0,
  );
}

/**
 * Calculates the maximum allowable offer bound if specified on profile.
 */
export function calculateMaxOffer(
  profile?: Pick<ProviderProfile, "maxOffer"> | null,
): number | undefined {
  return profile?.maxOffer && profile.maxOffer > 0 ? profile.maxOffer : undefined;
}

export interface OfferEarningsBreakdown {
  mode: "percentage" | "fixed";
  totalCents: number;
  totalSar: number;
  commissionPercent: number | null;
  platformFeeCents: number;
  platformFeeSar: number;
  netEarningsCents: number;
  netEarningsSar: number;
}

/**
 * Computes live offer fee & net earnings preview in SAR cents.
 * Preserves explicit 0% (and 0 fixed fee) without truthiness fallback.
 */
export function calculateOfferEarningsBreakdown(
  amountSar: number,
  profile?: Pick<
    ProviderProfile,
    "agreementType" | "agreementValue" | "effectiveCommissionPercent"
  > | null,
  globalDefaultCommissionPercent = 0,
): OfferEarningsBreakdown | null {
  if (typeof amountSar !== "number" || !Number.isFinite(amountSar) || amountSar <= 0) {
    return null;
  }

  const totalCents = Math.round(amountSar * 100);
  if (totalCents <= 0) {
    return null;
  }

  const hasExplicitEffectivePercent =
    typeof profile?.effectiveCommissionPercent === "number" &&
    Number.isFinite(profile.effectiveCommissionPercent);

  if (
    profile?.agreementType === "fixed" &&
    typeof profile.agreementValue === "number" &&
    Number.isFinite(profile.agreementValue) &&
    !hasExplicitEffectivePercent
  ) {
    const platformFeeCents = Math.max(0, Math.round(profile.agreementValue * 100));
    const netEarningsCents = Math.max(0, totalCents - platformFeeCents);
    return {
      mode: "fixed",
      totalCents,
      totalSar: totalCents / 100,
      commissionPercent: null,
      platformFeeCents,
      platformFeeSar: platformFeeCents / 100,
      netEarningsCents,
      netEarningsSar: netEarningsCents / 100,
    };
  }

  const rawPercent = hasExplicitEffectivePercent
    ? (profile!.effectiveCommissionPercent as number)
    : profile?.agreementType === "percentage" &&
        typeof profile.agreementValue === "number" &&
        Number.isFinite(profile.agreementValue)
      ? profile.agreementValue
      : typeof globalDefaultCommissionPercent === "number" &&
          Number.isFinite(globalDefaultCommissionPercent)
        ? globalDefaultCommissionPercent
        : 0;

  const commissionPercent = Math.min(100, Math.max(0, rawPercent));
  const platformFeeCents = Math.round((totalCents * commissionPercent) / 100);
  const netEarningsCents = totalCents - platformFeeCents;

  return {
    mode: "percentage",
    totalCents,
    totalSar: totalCents / 100,
    commissionPercent,
    platformFeeCents,
    platformFeeSar: platformFeeCents / 100,
    netEarningsCents,
    netEarningsSar: netEarningsCents / 100,
  };
}

export const OFFER_NOTE_MIN_LENGTH = 10;
export const OFFER_NOTE_MAX_LENGTH = 2000;

export function validateOfferNote(note: string): {
  valid: boolean;
  errorKey?: "note_too_short" | "note_too_long";
} {
  const trimmed = (note ?? "").trim();
  if (trimmed.length < OFFER_NOTE_MIN_LENGTH) {
    return { valid: false, errorKey: "note_too_short" };
  }
  if (trimmed.length > OFFER_NOTE_MAX_LENGTH) {
    return { valid: false, errorKey: "note_too_long" };
  }
  return { valid: true };
}

/**
 * Resolves the effective provider activationState from backend field or legacy status.
 */
export function resolveEffectiveActivationState(
  profile?: Pick<
    ProviderProfile,
    "status" | "activationState" | "activationFee" | "activationPaidAt" | "onboardingVersion" | "identityVerified"
  > | null,
): ProviderActivationState | null {
  if (!profile) return null;
  if (profile.activationState) return profile.activationState;
  if (profile.status === "rejected") return "rejected";
  if (profile.status === "suspended") return "suspended";
  if (profile.status === "approved") {
    if (profile.onboardingVersion === 2 && !profile.identityVerified) return "identity_required";
    if (
      typeof profile.activationFee === "number" &&
      profile.activationFee > 0 &&
      !profile.activationPaidAt
    ) {
      return "payment_required";
    }
    return "active";
  }
  return "pending_review";
}

/**
 * Resolves the effective destination of a provider profile, preserving legacy notary and category profiles.
 */
export function resolveEffectiveDestination(
  profile?: Pick<
    ProviderProfile,
    "destination" | "kind" | "categories" | "requestedCategories"
  > | null,
): ProviderDestination | null {
  if (!profile) return null;
  if (
    profile.destination === "services" ||
    profile.destination === "marketing" ||
    profile.destination === "legal"
  ) {
    return profile.destination;
  }
  if (profile.kind === "notary") {
    return "legal";
  }
  const categories = [
    ...(profile.categories || []),
    ...(profile.requestedCategories || []),
  ].filter(Boolean);
  if (categories.length > 0 && categories.every((c) => c === "marketing")) {
    return "marketing";
  }
  if (
    categories.length > 0 &&
    categories.every((c) => c === "legal" || c.startsWith("legal_"))
  ) {
    return "legal";
  }
  return "services";
}

export function hasDepartmentProviderAccess(
  profile:
    | Pick<
        ProviderProfile,
        "destination" | "kind" | "categories" | "requestedCategories"
      >
    | null
    | undefined,
  department: "marketing" | "legal",
): boolean {
  if (!profile) return false;
  if (profile.destination) return profile.destination === department;
  if (profile.kind === "notary") return department === "legal";
  return (profile.categories || []).some(category =>
    category === department || category.startsWith(department + "_")
  );
}

export function hasGeneralProviderAccess(
  profile:
    | Pick<
        ProviderProfile,
        "destination" | "kind" | "categories" | "services" | "requestedCategories"
      >
    | null
    | undefined,
): boolean {
  if (!profile) return false;
  if (profile.destination) return profile.destination === "services";
  if (
    Array.isArray(profile.services) &&
    profile.services.some((s) => !isDeptServiceCategory(s.category))
  ) {
    return true;
  }
  if (
    profile.kind !== "notary" &&
    Array.isArray(profile.categories) &&
    profile.categories.some((c) => !isDeptServiceCategory(c))
  ) {
    return true;
  }
  return false;
}

function isActiveProvider(profile?: ProviderProfile | null): profile is ProviderProfile {
  return !!profile && profile.status === "approved" && !profile.archivedAt &&
    resolveEffectiveActivationState(profile) === "active" &&
    !licenseDatesError(profile) && !providerLicenseExpired(profile);
}

export function canOpenProviderOpportunities(
  user: { role?: string } | null | undefined,
  profile?: ProviderProfile | null,
): boolean {
  return !!user && (user.role === "admin" || (isActiveProvider(profile) && hasGeneralProviderAccess(profile)));
}

export interface HubProviderTarget {
  key: string;
  labelAr: string;
  labelEn: string;
  href: string;
}

/**
 * Resolves provider-specific department links for the hub without elevating staff permissions.
 */
export function resolveHubProviderTargets(
  user:
    | {
        role?: string;
        departments?: unknown;
        departmentPermissions?: Record<string, unknown>;
      }
    | null
    | undefined,
  profile: ProviderProfile | null | undefined,
): HubProviderTarget[] {
  if (!user || !isActiveProvider(profile)) return [];
  const targets: HubProviderTarget[] = [];

  if (
    !canAccessDepartment(user, "marketing") &&
    hasDepartmentProviderAccess(profile, "marketing")
  ) {
    targets.push({
      key: "marketing_providers",
      labelAr: "إدارة التسويق",
      labelEn: "Marketing Providers",
      href: "/marketing/providers",
    });
  }

  if (
    !canAccessDepartment(user, "legal") &&
    hasDepartmentProviderAccess(profile, "legal")
  ) {
    targets.push({
      key: "legal_providers",
      labelAr: "الإدارة القانونية",
      labelEn: "Legal Providers",
      href: "/services/legal/providers",
    });
  }

  return targets;
}

/**
 * Determines whether a given opportunity is currently actionable (can accept a bid).
 * Guarantees that stale opportunities on previous pages or during refresh/page loading
 * are strictly NON-actionable.
 */
export function isOpportunityActionable(params: {
  item: Pick<ProviderOpportunity, "ownOffer" | "availableDeliveryModes" | "canOffer">;
  profile?: Pick<
    ProviderProfile,
    "status" | "activationState" | "activationFee" | "activationPaidAt"
  > | null;
  licenseBlocked: boolean;
  isPageLoading: boolean;
  isBusy: boolean;
}): boolean {
  const { item, profile, licenseBlocked, isPageLoading, isBusy } = params;

  if (isPageLoading || isBusy) return false;
  if (licenseBlocked) return false;
  if (resolveEffectiveActivationState(profile) !== "active") return false;
  if (item.canOffer === false) return false;
  if (item.ownOffer) return false;
  if (item.availableDeliveryModes && item.availableDeliveryModes.length === 0) return false;

  return true;
}

export interface FileValidationResult {
  valid: boolean;
  errorKey?: "invalid_type" | "file_too_large";
}

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates multipart file uploads for provider registration documents.
 */
export function validateUploadFile(file?: {
  type: string;
  size: number;
} | null): FileValidationResult {
  if (!file) {
    return { valid: false, errorKey: "invalid_type" };
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type) || file.size <= 0) {
    return { valid: false, errorKey: "invalid_type" };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, errorKey: "file_too_large" };
  }
  return { valid: true };
}

export interface OfferValidationResult {
  valid: boolean;
  errorKey?:
    | "amount_invalid"
    | "below_min"
    | "above_max"
    | "invalid_delivery_mode"
    | "note_too_short"
    | "note_too_long";
}

/**
 * Validates offer input before calling backend API.
 */
export function validateOfferSubmission(
  amount: number,
  mode: DeliveryMode,
  profile?: ProviderProfile | null,
  opportunity?: ProviderOpportunity | null,
  note?: string,
): OfferValidationResult {
  if (typeof amount !== "number" || isNaN(amount) || amount <= 0) {
    return { valid: false, errorKey: "amount_invalid" };
  }

  const minFloor = calculateMinOffer(profile);
  if (amount < minFloor) {
    return { valid: false, errorKey: "below_min" };
  }

  const maxCeiling = calculateMaxOffer(profile);
  if (maxCeiling !== undefined && amount > maxCeiling) {
    return { valid: false, errorKey: "above_max" };
  }

  // Delivery mode validation:
  const allowedModes = opportunity?.availableDeliveryModes ?? profile?.deliveryModes ?? ["online"];
  if (!allowedModes.includes(mode)) {
    return { valid: false, errorKey: "invalid_delivery_mode" };
  }

  if (note !== undefined) {
    const noteResult = validateOfferNote(note);
    if (!noteResult.valid) {
      return { valid: false, errorKey: noteResult.errorKey };
    }
  }

  return { valid: true };
}

export interface TrackingLinksContract {
  clientRequestsHref: string;
  clientRequestsLabelAr: string;
  clientRequestsLabelEn: string;
  providerRequestsHref: string;
  providerRequestsLabelAr: string;
  providerRequestsLabelEn: string;
  explanationAr: string;
  explanationEn: string;
}

/**
 * Returns accurate navigation contracts distinguishing provider opportunities from client tracking.
 * Note: /services/provider-requests is backed by /service-providers/my-requests which filters by
 * { where: { userId: id } } — it tracks the user's submitted provider-category requests, NOT assigned provider jobs.
 */
export function getTrackingNavigationContract(): TrackingLinksContract {
  return {
    clientRequestsHref: "/wallet?tab=requests",
    clientRequestsLabelAr: "متابعة طلباتي كعميل",
    clientRequestsLabelEn: "Track Client Requests",
    providerRequestsHref: "/services/provider-requests",
    providerRequestsLabelAr: "طلبات خدمات المزودين (الخاصة بي)",
    providerRequestsLabelEn: "My Provider Service Requests",
    explanationAr:
      "الفرص المعروضة هنا مخصصة للمزودين لتقديم عروض أسعار. لمتابعة الطلبات الشخصية التي أنشأتها كعميل أو طالب خدمة:",
    explanationEn:
      "Opportunities listed here are for providers to submit price bids. To track personal service requests submitted as a requester:",
  };
}
