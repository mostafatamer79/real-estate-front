// Central service catalog — single source for the service categories, their Arabic
// presentation (title/description/index), and their selectable service option lists.
// Previously triplicated across app/services/form/page.tsx and the admin services page.

export type ServiceCategoryId =
  | 'postPurchase'
  | 'legal'
  | 'construction'
  | 'marketing'
  | 'other';

export type ServiceItemStatus = 'enabled' | 'soon' | 'disabled';

export interface ServiceCatalogEntry {
  title: string;
  description: string;
  index: string;
  options: string[];
}

export interface CustomServiceCategory {
  id: string;
  title: string;
  description: string;
  status: ServiceItemStatus;
  index?: string;
  createdAt?: string;
}

export interface CustomServiceItem {
  id: string;
  category: string;
  name: string;
  displayName?: string;
  description?: string;
  sceneId?: string;
  deleted?: boolean;
  status: ServiceItemStatus;
  createdAt?: string;
}

export const SERVICE_CATALOG: Record<ServiceCategoryId, ServiceCatalogEntry> = {
  postPurchase: {
    title: 'خدمات ما بعد الشراء',
    description: 'نقدم لك حلولاً متكاملة للعناية بمنزلك وتجهيزه بأفضل المعايير.',
    index: '01',
    options: ['الغاز', 'نقل وتركيب الأثاث', 'التأمين على المنزل', 'الصيانة (سباكة / كهرباء)', 'خدمة التنظيف', 'تنسيق حدائق', 'أنظمة أمنية', 'أخرى'],
  },
  legal: {
    title: 'الخدمات القانونية',
    description: 'حلول قانونية احترافية مدعومة بفريق من الخبراء لضمان حقوقك العقارية.',
    index: '02',
    options: [],
  },
  construction: {
    title: 'خدمات البناء والمقاولات',
    description: 'خبرة متكاملة في البناء، التشطيب، والإشراف الهندسي.',
    index: '03',
    options: ['مقاول عظم', 'تصميم هندسي', 'تشطيبات', 'كهرباء', 'سباكة', 'نجارة', 'دهانات', 'ألمنيوم', 'إشراف هندسي', 'تصميم داخلي', 'أخرى'],
  },
  marketing: {
    title: 'خدمات التسويق العقاري',
    description: 'نبرز جمال عقارك بأحدث تقنيات التصوير والحملات الجذابة.',
    index: '04',
    options: ['تصوير فوتوغرافي للعقار', 'حملة إعلانية (وسائل التواصل الاجتماعي)', 'حملة إعلانية (إعلانات طرق/تقليدية)', 'أخرى'],
  },
  other: {
    title: 'خدمات أخرى',
    description: 'خدمات استشارية وتقييمية شاملة تلبي كافة احتياجاتك العقارية.',
    index: '05',
    options: ['التقييم العقاري', 'المسح الهندسي', 'تمويل عقاري', 'أخرى'],
  },
};

export const SERVICE_CATEGORY_IDS = Object.keys(SERVICE_CATALOG) as ServiceCategoryId[];

export type LegalCategoryId = 'disputes' | 'contracts' | 'documentation' | 'other';

export interface LegalSubcategory {
  id: LegalCategoryId;
  /** Settings key suffix: service_form_legal_<formKey> and module_legal_<formKey> */
  formKey: 'legal_disputes' | 'legal_contracts' | 'legal_documentation' | 'legal_other';
  title: string;
  description: string;
}

export const LEGAL_SUBCATEGORIES: LegalSubcategory[] = [
  { id: 'disputes',      formKey: 'legal_disputes',      title: 'المنازعات العقارية', description: 'منازعات الملكية، البيع، الرهن والمخالفات' },
  { id: 'contracts',     formKey: 'legal_contracts',     title: 'العقود',             description: 'إنشاء العقود أو إرسالها للمراجعة' },
  { id: 'documentation', formKey: 'legal_documentation', title: 'التوثيق',            description: 'رفع صك الملكية ومستندات البيع' },
  { id: 'other',         formKey: 'legal_other',         title: 'أخرى',               description: 'استشارات قانونية أو تقارير قانونية' },
];

export const CUSTOM_SERVICE_CATALOG_KEY = 'custom_service_catalog';
export const CUSTOM_SERVICE_CATEGORIES_KEY = 'custom_service_categories';

export const makeServicePriceKey = (category: string, service: string) =>
  `service_price_${category}_${service}`.replace(/\s+/g, "_").toLowerCase();

export const makeServiceItemFlagKey = (category: string, service: string) =>
  `service_item_${category}_${service}`.replace(/\s+/g, "_").toLowerCase();

export const normalizeServiceStatus = (value: unknown): ServiceItemStatus => {
  if (value === 'soon' || value === 'disabled') return value;
  return 'enabled';
};


export const slugifyCustomCategory = (value: string) => {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_\u0600-\u06ff-]/g, '');
  return normalized || `category_${Date.now()}`;
};

export const parseCustomCategories = (raw: string | undefined | null): CustomServiceCategory[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): CustomServiceCategory | null => {
        if (!item || typeof item !== 'object') return null;
        const id = String(item.id || '').trim();
        const title = String(item.title || '').trim();
        if (!id || !title) return null;
        return {
          id,
          title,
          description: String(item.description || '').trim(),
          status: normalizeServiceStatus(item.status),
          index: typeof item.index === 'string' ? item.index : undefined,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
        };
      })
      .filter((item): item is CustomServiceCategory => Boolean(item));
  } catch {
    return [];
  }
};

export const parseCustomServices = (raw: string | undefined | null): CustomServiceItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): CustomServiceItem | null => {
        if (!item || typeof item !== 'object') return null;
        const category = String(item.category || '').trim();
        const name = String(item.name || '').trim();
        if (!category || !name) return null;
        return {
          id: String(item.id || `${category}_${name}`),
          category,
          name,
          displayName: typeof item.displayName === 'string' ? item.displayName.trim() : undefined,
          description: typeof item.description === 'string' ? item.description.trim() : undefined,
          sceneId: typeof item.sceneId === 'string' ? item.sceneId.trim() : undefined,
          deleted: item.deleted === true,
          status: normalizeServiceStatus(item.status),
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
        };
      })
      .filter((item): item is CustomServiceItem => Boolean(item));
  } catch {
    return [];
  }
};

export const getCustomServicesForCategory = (
  customServices: CustomServiceItem[] | undefined,
  category: string,
) => (customServices || []).filter((service) => service.category === category);

export const getServiceNamesForCategory = (
  category: string,
  customServices: CustomServiceItem[] | undefined,
) => {
  const base = category === 'legal' ? LEGAL_SERVICE_OPTIONS.legal : SERVICE_CATALOG[category as ServiceCategoryId]?.options || LEGAL_SERVICE_OPTIONS[category] || [];
  const custom = getCustomServicesForCategory(customServices, category).map((service) => service.name);
  const removed = new Set(getCustomServicesForCategory(customServices, category).filter(item => item.deleted).map(item => item.name));
  return Array.from(new Set([...base, ...custom])).filter(name => !removed.has(name));
};

export const LEGAL_SERVICE_OPTIONS: Record<string, string[]> = {
  legal: ['المنازعات العقارية', 'العقود', 'التوثيق', 'أخرى'],
  legal_disputes: ['نزاعات الملكية', 'عقود البيع والإيجار', 'قضايا الرهن العقاري', 'مخالفات البناء', 'نزع الملكية للمصلحة العامة', 'مشاكل في مشاريع التطوير', 'قضايا التركات العقارية', 'أخرى'],
  legal_contracts: ['عقد بيع', 'عقد إيجار', 'عقد الانتفاع العقاري', 'عقد الهبة العقاري', 'عقد الرهن العقاري', 'عقد الاستثمار العقاري', 'مراجعة العقود', 'أخرى'],
  legal_documentation: ['توثيق', 'توثيق صك الملكية', 'توثيق مستندات البيع', 'توثيق بيانات الأطراف', 'أخرى'],
  legal_other: ['استشارة قانونية', 'تقرير قانوني', 'خدمة قانونية مخصصة', 'أخرى'],
};
export function getServiceDisplayName(category: string, name: string, custom: CustomServiceItem[] | undefined) {
  return custom?.find(item => item.category === category && item.name === name)?.displayName || name;
}

export const ENGLISH_SERVICE_LABELS: Record<string, string> = {
  "الغاز": "Gas",
  "نقل وتركيب الأثاث": "Furniture moving & installation",
  "التأمين على المنزل": "Home insurance",
  "الصيانة (سباكة / كهرباء)": "Maintenance (plumbing / electrical)",
  "خدمة التنظيف": "Cleaning service",
  "تنسيق حدائق": "Landscaping",
  "أنظمة أمنية": "Security systems",
  "مقاول عظم": "Structural contractor",
  "تصميم هندسي": "Engineering design",
  "تشطيبات": "Finishing",
  "كهرباء": "Electrical",
  "سباكة": "Plumbing",
  "نجارة": "Carpentry",
  "دهانات": "Painting",
  "ألمنيوم": "Aluminium",
  "إشراف هندسي": "Engineering supervision",
  "تصميم داخلي": "Interior design",
  "تصوير فوتوغرافي للعقار": "Property photography",
  "حملة إعلانية (وسائل التواصل الاجتماعي)": "Social media campaign",
  "حملة إعلانية (إعلانات طرق/تقليدية)": "Outdoor / traditional campaign",
  "التقييم العقاري": "Property valuation",
  "المسح الهندسي": "Engineering survey",
  "تمويل عقاري": "Property financing",
  "أخرى": "Other",
};

export const ENGLISH_CATEGORY_LABELS: Record<string, string> = {
  postPurchase: "Post-Purchase Services",
  legal: "Legal Services",
  construction: "Construction & Contracting",
  marketing: "Marketing Services",
  other: "Other Services",
};

export function getBilingualServiceLabel(
  category: string,
  canonicalName: string,
  custom: CustomServiceItem[] | undefined,
  ar = true,
): string {
  const customOrCanonical = getServiceDisplayName(category, canonicalName, custom);
  if (!ar && customOrCanonical === canonicalName) {
    return ENGLISH_SERVICE_LABELS[canonicalName] || customOrCanonical;
  }
  return customOrCanonical;
}

export function getBilingualCategoryLabel(
  categoryId: string,
  arabicTitle: string,
  ar = true,
): string {
  if (ar) {
    if (arabicTitle !== categoryId) return arabicTitle;
    return SERVICE_CATALOG[categoryId as ServiceCategoryId]?.title
      || LEGAL_SUBCATEGORIES.find(branch => branch.formKey === categoryId)?.title
      || arabicTitle;
  }
  return ENGLISH_CATEGORY_LABELS[categoryId] || arabicTitle;
}

// Labels may change, but submitted values stay stable for forms and historical data.
export function applyCatalogToForm(
  def: import('@/types/service-form').ServiceFormDef,
  category: string,
  custom: CustomServiceItem[] = [],
  flags: Record<string, ServiceItemStatus> = {},
): import('@/types/service-form').ServiceFormDef {
  const normalized = (value: string) => value.replace(/[أإآ]/g, 'ا').trim();
  const changes = custom.filter(item => item.category === category);
  const known = getServiceNamesForCategory(category, custom);
  const matches = (target: string) => target === 'serviceType' || target === 'metadata.catalogService'
    || (category === 'legal_disputes' && target === 'metadata.disputeType')
    || (category === 'legal_contracts' && target === 'metadata.type');
  const fields = [...def.fields];
  if (category.startsWith('legal_') && !fields.some(field => matches(field.target) && field.options) && known.length) {
    fields.unshift({ id: 'catalogService', type: 'select', label: 'الخدمة المطلوبة', target: 'metadata.catalogService', options: known.map(name => ({ value: name, label: name })) });
  }
  return { ...def, fields: fields.map(field => {
    if (!matches(field.target) || !field.options) return field;
    const options = [...field.options];
    for (const item of changes) if (!options.some(option => normalized(option.value) === normalized(item.name))) options.push({ value: item.name, label: item.name });
    return { ...field, options: options.flatMap(option => {
      const change = changes.find(item => normalized(item.name) === normalized(option.value));
      const status = change?.status || flags[makeServiceItemFlagKey(category, option.value)] || option.status || 'enabled';
      if (change?.deleted || status === 'disabled') return [];
      return [{ ...option, label: change?.displayName || option.label, status, disabled: option.disabled || status === 'soon' }];
    }) };
  }) };
}
