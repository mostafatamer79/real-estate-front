"use client";

import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import {
  getBilingualCategoryLabel,
  getBilingualServiceLabel,
} from "@/lib/service-catalog";
import type { ServiceGrant } from "@/lib/providers";
import {
  generalServiceTree,
  hasServiceGrant,
  serviceTree,
  toggleServiceGrant,
} from "@/lib/service-navigation";

export default function ServiceGrantPicker({
  selected = [],
  onChange,
  excludeDepartmentCategories = true,
  disabled = false,
  idPrefix = "grant",
}: {
  selected?: ServiceGrant[];
  onChange: (next: ServiceGrant[]) => void;
  excludeDepartmentCategories?: boolean;
  disabled?: boolean;
  idPrefix?: string;
}) {
  const { settings } = useSettings();
  const { language } = useLanguage();
  const ar = language === "ar";

  const tree = excludeDepartmentCategories
    ? generalServiceTree(settings.customServices, settings.customCategories)
    : serviceTree(settings.customServices, settings.customCategories);

  return (
    <div className="space-y-3" dir={ar ? "rtl" : "ltr"}>
      {tree.map((category) => {
        const categoryTitle = getBilingualCategoryLabel(
          category.id,
          category.title,
          ar,
        );
        const selectedInCategory = selected.filter(
          (item) =>
            item.category === category.id ||
            category.children.some((child) => child.id === item.category),
        ).length;

        return (
          <details
            key={category.id}
            open={selectedInCategory > 0 || undefined}
            className="rounded-xl border border-border bg-background/60 p-3"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-sm">
              <span>{categoryTitle}</span>
              <span className="text-xs font-medium text-muted-foreground">
                {selectedInCategory > 0
                  ? ar
                    ? `${selectedInCategory} مختارة`
                    : `${selectedInCategory} selected`
                  : ar
                    ? "اضغط للاختيار"
                    : "Expand"}
              </span>
            </summary>

            <div className="mt-3 space-y-3">
              {category.children.map((branch) => {
                const branchTitle = getBilingualCategoryLabel(
                  branch.id,
                  branch.title,
                  ar,
                );
                return (
                  <div
                    key={branch.id}
                    className="space-y-2 rounded-lg bg-muted/50 p-3"
                  >
                    {category.children.length > 1 && (
                      <p className="text-xs font-semibold text-muted-foreground">
                        {branchTitle}
                      </p>
                    )}
                    {branch.services.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {ar
                          ? "لا توجد خدمات معرفة ضمن هذا القسم"
                          : "No services defined in this category"}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {branch.services.map((canonicalService) => {
                          const checked = hasServiceGrant(
                            selected,
                            branch.id,
                            canonicalService,
                          );
                          const displayLabel = getBilingualServiceLabel(
                            branch.id,
                            canonicalService,
                            settings.customServices,
                            ar,
                          );
                          const inputId = `${idPrefix}-${branch.id}-${canonicalService}`;
                          return (
                            <label
                              key={inputId}
                              htmlFor={inputId}
                              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors hover:border-primary/40"
                            >
                              <input
                                id={inputId}
                                type="checkbox"
                                disabled={disabled}
                                checked={checked}
                                onChange={() =>
                                  onChange(
                                    toggleServiceGrant(selected, {
                                      category: branch.id,
                                      service: canonicalService,
                                    }),
                                  )
                                }
                                className="size-4 shrink-0 accent-[var(--pr-gold,#946528)]"
                              />
                              <span className="leading-snug">{displayLabel}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
