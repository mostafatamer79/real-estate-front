import type { CreateOfferDto, UpdateOfferDto } from '@/types/api';

export const offerEditorFields = ['propertyType','area','price','city','neighborhood','propertyAge','direction','deedType','propertyCondition','locationUrl','additionalNotes'] as const;
export type OfferEditorField = typeof offerEditorFields[number];
export type OfferEditorValues = Record<OfferEditorField, string> & { dealType?: string };

type Publisher = {
  role?: string;
  departments?: string[];
  departmentPermissions?: Record<string, unknown>;
};

export function canPublishOffer(user?: Publisher | null, agentAllowList?: string): boolean {
  if (!user?.role) return false;
  if (user.role === 'admin') return true;
  const permissions = user.departmentPermissions || {};
  if (permissions.offers === false || permissions.offers === 'view' || permissions.offers === 'none') return false;
  if (user.role === 'agent' && agentAllowList?.trim()) {
    const allowed = agentAllowList.split(',').map(key => key.trim());
    return allowed.includes('offers') || (allowed.includes('properties') &&
      permissions.properties !== false && permissions.properties !== 'none');
  }
  if (['agent', 'broker', 'real_estate_office', 'owner'].includes(user.role)) return true;
  if (!['manager', 'employee', 'finance', 'finance_admin'].includes(user.role)) return false;
  return ['offers', 'properties'].some(key => {
    const permission = permissions[key];
    return permission === true || permission === 'manage' ||
      (permission == null && Boolean(user.departments?.includes(key)));
  });
}

// The API has one public description field, not a separate street-address column.
export function offerDescriptionFields<T extends { address?: string; additionalNotes?: string }>(values: T) {
  const { address, additionalNotes, ...fields } = values;
  return { ...fields, additionalNotes: [additionalNotes, address?.trim()].filter(Boolean).join('\n') };
}

export const emptyOfferEditor: OfferEditorValues = { propertyType:'', area:'', price:'', city:'', neighborhood:'', propertyAge:'', direction:'', deedType:'', propertyCondition:'', locationUrl:'', additionalNotes:'' };

export function offerEditorValues(value: Partial<CreateOfferDto>): OfferEditorValues {
  return Object.fromEntries(offerEditorFields.map(key => [key, value[key] === undefined || value[key] === null ? '' : String(value[key])])) as OfferEditorValues;
}

/** Edit only the fields this form owns; never replace images, ownership or other listing data. */
export function offerEditorPayload(values: OfferEditorValues, original?: OfferEditorValues): UpdateOfferDto {
  const output: Record<string, string | number> = original ? {} : {
    dealType: values.dealType || 'sale',
    status: 'published',
  };
  for (const key of offerEditorFields) {
    const value = (values[key] || '').trim();
    const optional = key === 'additionalNotes' || key === 'locationUrl';
    if (!optional && !value) throw new Error('required');
    if (!original && optional && !value) continue;
    if (key === 'area' || key === 'price') {
      const numeric = Number(value);
      if (!Number.isFinite(numeric) || numeric <= 0 || (key === 'area' && numeric < 1)) throw new Error('positive');
      if (!original || numeric !== Number(original[key])) output[key] = numeric;
    } else if (!original || value !== (original[key] || '').trim()) {
      output[key] = value;
    }
  }
  return output;
}
