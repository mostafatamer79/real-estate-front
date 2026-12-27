import {
  getBilingualServiceLabel, getCustomServicesForCategory, getServiceNamesForCategory,
  LEGAL_SUBCATEGORIES, makeServiceItemFlagKey, type CustomServiceItem, type ServiceItemStatus,
} from "./service-catalog";

export interface DirectoryItem {
  key: string;
  name: string;
  renamed: boolean;
  label: string;
  description?: string;
  sceneId?: string;
  soon: boolean;
  href: string;
}

export interface DirectoryCategory {
  id: string;
  title: string;
  description: string;
  status?: ServiceItemStatus;
  services: DirectoryItem[];
}

interface DirectorySettings {
  customServices: CustomServiceItem[];
  moduleFlags: Record<string, ServiceItemStatus>;
}

// Keep the canonical service name in form URLs, even when an admin renames a label.
export function directoryItems(category: { id: string; status?: ServiceItemStatus },
  settings: DirectorySettings, ar: boolean, isAdmin: boolean): DirectoryItem[] {
  const { id } = category;
  const { customServices, moduleFlags } = settings;
  const custom = getCustomServicesForCategory(customServices, id);
  const names = getServiceNamesForCategory(id, customServices);
  const legal = id === "legal";
  return names.flatMap(name => {
    const override = custom.find(item => item.name === name);
    const branch = legal ? LEGAL_SUBCATEGORIES.find(sub => sub.title === name) : undefined;
    const branchStatus = legal ? moduleFlags[branch?.formKey ?? "legal_other"] : undefined;
    const status = override?.status || moduleFlags[makeServiceItemFlagKey(id, name)];
    if (status === "disabled" || branchStatus === "disabled" || category.status === "disabled") return [];
    const soon = category.status === "soon" || status === "soon" || branchStatus === "soon";
    const params = new URLSearchParams({ type: id });
    if (legal) params.set("category", branch?.id ?? "other");
    if (!branch) params.set("service", name);
    if (soon && isAdmin) params.set("preview", "1");
    const englishLegal = { disputes: "Property disputes", contracts: "Contracts", documentation: "Documentation", other: "Legal advice" };
    const label = branch && !ar && !override?.displayName ? englishLegal[branch.id]
      : getBilingualServiceLabel(id, name, custom, ar);
    return [{ key: name, name, renamed: Boolean(override?.displayName && override.displayName !== name), label,
      description: override?.description, sceneId: override?.sceneId, soon, href: "/services/form?" + params }];
  });
}

export function searchText(text: string) {
  return text.toLowerCase().normalize("NFKC").replace(/[\u064b-\u065f\u0670ـ]/g, "")
    .replace(/[إأآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
}
