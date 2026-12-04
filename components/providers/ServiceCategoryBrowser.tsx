"use client";

import { useId } from "react";
import { useSettings } from "@/context/SettingsContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  getBilingualCategoryLabel,
  getBilingualServiceLabel,
} from "@/lib/service-catalog";
import type { ServiceGrant } from "@/lib/providers";
import {
  generalServiceTree,
  serviceGrant,
  serviceTree,
  type ServiceSelection,
} from "@/lib/service-navigation";

export default function ServiceCategoryBrowser({
  value,
  onChange,
  grants,
  serviceGrants,
  excludeDepartmentCategories = false,
}: {
  value: ServiceSelection;
  onChange: (value: ServiceSelection) => void;
  grants?: string[];
  serviceGrants?: ServiceGrant[];
  excludeDepartmentCategories?: boolean;
}) {
  const { settings } = useSettings();
  const { language } = useLanguage();
  const ar = language === "ar";
  const id = useId();
  const tree = excludeDepartmentCategories
    ? generalServiceTree(settings.customServices, settings.customCategories)
    : serviceTree(settings.customServices, settings.customCategories);
  const category = tree.find((item) => item.id === value.category);
  const branches = category?.children || [];
  const branch =
    branches.find((item) => item.id === value.branch) ||
    (branches.length === 1 ? branches[0] : undefined);

  const grantStatusForKey = (
    key: string,
    totalServicesInKey?: number,
  ): "approved" | "partial" | "unapproved" | null => {
    const hasExactGrants = Array.isArray(serviceGrants) && serviceGrants.length > 0;
    const hasLegacyGrants = Array.isArray(grants) && grants.length > 0;
    if (!hasExactGrants && !hasLegacyGrants) return null;

    if (hasExactGrants) {
      const matching = serviceGrants!.filter(
        (g) => g.category === key || g.category.startsWith(`${key}_`),
      );
      if (matching.length > 0) {
        if (
          typeof totalServicesInKey === "number" &&
          totalServicesInKey > 0 &&
          matching.length >= totalServicesInKey
        ) {
          return "approved";
        }
        return "partial";
      }
    }
    if (hasLegacyGrants) {
      return serviceGrant(grants!, key);
    }
    return "unapproved";
  };

  const grantLabel = (key: string, totalServicesInKey?: number) => {
    const status = grantStatusForKey(key, totalServicesInKey);
    if (!status) return "";
    return status === "approved"
      ? ar
        ? " — معتمد لك"
        : " — Approved"
      : status === "partial"
        ? ar
          ? " — بعض الخدمات معتمدة"
          : " — Some services approved"
        : ar
          ? " — للاستعراض فقط"
          : " — Browse only";
  };

  const serviceGrantLabel = (branchId: string, serviceName: string) => {
    const hasExactGrants = Array.isArray(serviceGrants) && serviceGrants.length > 0;
    const hasLegacyGrants = Array.isArray(grants) && grants.length > 0;
    if (!hasExactGrants && !hasLegacyGrants) return "";
    if (
      hasExactGrants &&
      serviceGrants!.some(
        (g) => g.category === branchId && g.service === serviceName,
      )
    ) {
      return ar ? " — معتمد لك" : " — Approved";
    }
    if (!hasExactGrants && hasLegacyGrants && serviceGrant(grants!, branchId) === "approved") {
      return ar ? " — معتمد لك" : " — Approved";
    }
    return ar ? " — للاستعراض فقط" : " — Browse only";
  };

  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <section
      aria-label={
        ar ? "أقسام الخدمات وتفريعاتها" : "Service categories and branches"
      }
      className="space-y-4 rounded-xl border border-border bg-card p-4"
      dir={ar ? "rtl" : "ltr"}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-category`} className="block text-sm font-semibold">
          {ar ? "القسم" : "Category"}
        </label>
        <select
          id={`${id}-category`}
          value={category?.id || ""}
          onChange={(event) =>
            onChange({ category: event.target.value || undefined })
          }
          className={selectClass}
        >
          <option value="">{ar ? "كل الخدمات" : "All services"}</option>
          {tree.map((item) => {
            const totalInCategory = item.children.reduce(
              (sum, ch) => sum + ch.services.length,
              0,
            );
            return (
              <option key={item.id} value={item.id}>
                {getBilingualCategoryLabel(item.id, item.title, ar)}
                {grantLabel(item.id, totalInCategory)}
              </option>
            );
          })}
        </select>
      </div>
      {category && branches.length > 1 && (
        <div className="space-y-2">
          <label htmlFor={`${id}-branch`} className="block text-sm font-semibold">
            {ar ? "الفرع" : "Branch"}
          </label>
          <select
            id={`${id}-branch`}
            value={value.branch || ""}
            onChange={(event) =>
              onChange({
                category: category.id,
                branch: event.target.value || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">
              {ar ? "كل فروع القسم" : "All category branches"}
            </option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {getBilingualCategoryLabel(item.id, item.title, ar)}
                {grantLabel(item.id, item.services.length)}
              </option>
            ))}
          </select>
        </div>
      )}
      {branch && (
        <div className="space-y-2">
          <label htmlFor={`${id}-service`} className="block text-sm font-semibold">
            {ar ? "الخدمة" : "Service"}
          </label>
          <select
            id={`${id}-service`}
            value={value.service || ""}
            onChange={(event) =>
              onChange({
                ...value,
                service: event.target.value || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">
              {ar ? "كل خدمات الفرع" : "All branch services"}
            </option>
            {branch.services.map((name) => (
              <option key={name} value={name}>
                {getBilingualServiceLabel(
                  branch.id,
                  name,
                  settings.customServices,
                  ar,
                )}
                {serviceGrantLabel(branch.id, name)}
              </option>
            ))}
          </select>
        </div>
      )}
      {(grants || serviceGrants) && (
        <p className="text-sm text-muted-foreground">
          {ar
            ? "يمكنك استعراض جميع طلبات الخدمات العامة. تقديم العروض متاح فقط للخدمات المعتمدة لك في ملفك."
            : "You can browse all general service requests. Submitting offers is enabled only for your approved service grants."}
        </p>
      )}
    </section>
  );
}
