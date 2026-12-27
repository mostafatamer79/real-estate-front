export type PackageDiscountPeriod = 'both' | 'monthly' | 'yearly';
export type PackageBillingPeriod = 'شهري' | 'سنوي';

export interface PackagePricing {
  isFree?: boolean;
  durationDays?: number | null;
  monthlyPrice: number | string;
  yearlyPrice: number | string;
  discount?: number | string;
  discountPeriod?: PackageDiscountPeriod;
}

export function getPackageDiscount(pkg: PackagePricing, billingPeriod: PackageBillingPeriod): number {
  if (pkg.isFree === true) return 0;
  const period = billingPeriod === 'سنوي' ? 'yearly' : 'monthly';
  const scope = pkg.discountPeriod ?? 'both';
  return scope === 'both' || scope === period ? Number(pkg.discount || 0) : 0;
}

export function getPackagePrice(pkg: PackagePricing, billingPeriod: PackageBillingPeriod): number {
  if (pkg.isFree === true) return 0;
  const raw = billingPeriod === 'سنوي' ? pkg.yearlyPrice : pkg.monthlyPrice;
  const price = Number(raw);
  const discount = getPackageDiscount(pkg, billingPeriod);
  if (raw == null || !String(raw).trim() || !Number.isFinite(price) || price < 0 ||
      !Number.isFinite(discount) || discount < 0 || discount > 100) return NaN;
  const cents = Math.round(price * 100);
  const basisPoints = Math.round(discount * 100);
  return Math.round(cents * (10000 - basisPoints) / 10000) / 100;
}

export function subscriptionDestination(subscription?: { id: string; status: string; amount?: number | string }) {
  if (!subscription?.id) return null;
  if (subscription.status === 'نشط') return '/profile';
  const amount = Number(subscription.amount);
  return subscription.status === 'معلق' && Number.isFinite(amount) && amount > 0
    ? `/wallet?subscription=${encodeURIComponent(subscription.id)}`
    : null;
}
