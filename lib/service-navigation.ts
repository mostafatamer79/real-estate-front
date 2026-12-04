import {
  SERVICE_CATALOG, LEGAL_SUBCATEGORIES, getServiceNamesForCategory, getServiceDisplayName,
  type CustomServiceItem, type CustomServiceCategory,
} from './service-catalog';

export interface ServiceSelection {
  category?: string;
  branch?: string;
  service?: string;
}

export interface ServiceGrantItem {
  category: string;
  service: string;
}

export function isDepartmentServiceCategory(categoryId: string | null | undefined): boolean {
  const id = String(categoryId || '').trim();
  return id === 'legal' || id.startsWith('legal_') || id === 'marketing';
}

export function serviceTree(custom: CustomServiceItem[] = [], categories: CustomServiceCategory[] = []) {
  return [
    ...Object.entries(SERVICE_CATALOG),
    ...categories.filter(category => category.status !== 'disabled')
      .map(category => [category.id, { title: category.title }] as const),
  ].map(([id, category]) => ({
    id, title: category.title,
    children: id === 'legal'
      ? LEGAL_SUBCATEGORIES.filter(sub => getServiceNamesForCategory('legal', custom).includes(sub.title)).map(sub => ({ id: sub.formKey, title: getServiceDisplayName('legal', sub.title, custom), services: getServiceNamesForCategory(sub.formKey, custom) }))
      : [{ id, title: category.title, services: getServiceNamesForCategory(id, custom) }],
  }));
}

export function generalServiceTree(custom: CustomServiceItem[] = [], categories: CustomServiceCategory[] = []) {
  return serviceTree(custom, categories).filter(category => !isDepartmentServiceCategory(category.id));
}

export function normalizeServiceGrants(grants?: readonly ServiceGrantItem[] | null): ServiceGrantItem[] {
  if (!Array.isArray(grants)) return [];
  const seen = new Set<string>();
  const normalized: ServiceGrantItem[] = [];
  for (const grant of grants) {
    const category = String(grant?.category || '').trim();
    const service = String(grant?.service || '').trim();
    if (!category || !service) continue;
    const key = `${category}::${service}`;
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ category, service });
  }
  return normalized;
}

export function filterGeneralServiceGrants(grants?: readonly ServiceGrantItem[] | null): ServiceGrantItem[] {
  return normalizeServiceGrants(grants).filter(grant => !isDepartmentServiceCategory(grant.category));
}

export function hasServiceGrant(
  grants: readonly ServiceGrantItem[] | null | undefined,
  category: string,
  service: string,
): boolean {
  if (!Array.isArray(grants)) return false;
  return grants.some(grant => grant.category === category && grant.service === service);
}

export function toggleServiceGrant(
  grants: readonly ServiceGrantItem[] | null | undefined,
  target: ServiceGrantItem,
): ServiceGrantItem[] {
  const normalized = normalizeServiceGrants(grants);
  const category = String(target.category || '').trim();
  const service = String(target.service || '').trim();
  if (!category || !service) return normalized;
  const exists = normalized.some(item => item.category === category && item.service === service);
  if (exists) {
    return normalized.filter(item => !(item.category === category && item.service === service));
  }
  return [...normalized, { category, service }];
}

export function categoriesFromServiceGrants(grants?: readonly ServiceGrantItem[] | null): string[] {
  return Array.from(new Set(normalizeServiceGrants(grants).map(grant => grant.category)));
}

export function serviceGrant(grants: string[], category: string): 'approved' | 'partial' | 'unapproved' {
  if (grants.some(grant => category === grant || category.startsWith(`${grant}_`))) return 'approved';
  if (grants.some(grant => grant.startsWith(`${category}_`))) return 'partial';
  return 'unapproved';
}

export function requestServiceBranch(request: { category?: string | null; serviceType: string; metadata?: Record<string, unknown>; serviceCategory?: string }) {
  if (request.serviceCategory) return request.serviceCategory;
  if (request.category !== 'legal') return request.category;
  const type = request.serviceType || '';
  const metadata = request.metadata || {};
  if (/توثيق|إفراغ|افراغ|notary|notarization/.test(type) || metadata.deedInfo) return 'legal_documentation';
  if (/منازع|نزاع|dispute/.test(type) || metadata.disputeType) return 'legal_disputes';
  if (/عقد|عقود|contracts/.test(type) || metadata.contractDetails) return 'legal_contracts';
  return 'legal_other';
}

export function requestMatchesService(
  request: { category?: string | null; serviceType: string; metadata?: Record<string, unknown>; serviceCategory?: string },
  selection: ServiceSelection,
) {
  const category = request.category ?? '';
  return (!selection.category || category === selection.category || category.startsWith(`${selection.category}_`))
    && (!selection.branch || requestServiceBranch(request) === selection.branch)
    && (!selection.service || request.serviceType === selection.service);
}
