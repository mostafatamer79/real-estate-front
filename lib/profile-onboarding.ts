export type ProfileCompletionFields = {
  firstName: string;
  lastName: string;
  role: string;
  licenseNumber: string;
  brokerType?: 'individual' | 'office';
  commercialRegistrationNumber?: string;
  roleOtherDescription: string;
  address: string;
  city: string;
  country: string;
};

export class ProfileCompletionError extends Error {
  constructor(public code: 'names_required' | 'license_required' | 'registration_required' | 'role_requires_contact') {
    super(code);
    this.name = 'ProfileCompletionError';
  }
}

export function profileRoleAction(currentRole: string, selectedRole: string): 'save' | 'apply' | 'contact' {
  if (selectedRole === currentRole || ['user', 'owner', 'viewer'].includes(selectedRole)) return 'save';
  return ['agent', 'broker'].includes(selectedRole) ? 'apply' : 'contact';
}

function brokerageEvidence(fields: Pick<ProfileUpdateFields, 'role' | 'brokerType' | 'commercialRegistrationNumber'>): Record<string, string> {
  if (fields.role === 'agent') return { brokerType: 'individual' };
  if (fields.role !== 'broker') return {};
  if (fields.brokerType !== 'office') return { brokerType: 'individual' };
  const registration = fields.commercialRegistrationNumber?.trim();
  if (!registration) throw new ProfileCompletionError('registration_required');
  return { brokerType: 'office', commercialRegistrationNumber: registration };
}

function providerContinuation(currentRole: string, fields: ProfileUpdateFields & { address?: string }, destination: string) {
  if (!['legal', 'marketing', 'services'].includes(destination)) throw new ProfileCompletionError('role_requires_contact');
  const profile: Record<string, string> = { role: currentRole, firstName: fields.firstName.trim() };
  for (const key of ['lastName', 'address', 'city', 'country'] as const) {
    if (typeof fields[key] === 'string') profile[key] = fields[key].trim();
  }
  return { profile, application: undefined, continueTo: '/service-providers?destination=' + destination };
}

// Mirror the existing profile controller's self-service boundary. Professional
// applications never change the active role before the server reviews them.
export function profileCompletionPlan(currentRole: string, form: ProfileCompletionFields, destination = '') {
  if (!form.firstName.trim() || !form.lastName.trim()) throw new ProfileCompletionError('names_required');
  if (destination) return providerContinuation(currentRole, form, destination);
  const action = profileRoleAction(currentRole, form.role);
  const professionalApplication = action === 'apply';
  if (action === 'contact') {
    throw new ProfileCompletionError('role_requires_contact');
  }
  const license = form.licenseNumber.trim();
  if (['agent', 'broker', 'real_estate_office', 'lawyer', 'notary', 'legal_consultant'].includes(form.role) && !license) {
    throw new ProfileCompletionError('license_required');
  }
  const profile: Record<string, string> = {
    ...brokerageEvidence(form),
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    role: professionalApplication ? currentRole : form.role,
    address: form.address,
    city: form.city,
    country: form.country,
  };
  if (form.role === 'other') profile.roleOtherDescription = form.roleOtherDescription;
  if (!professionalApplication && ['agent', 'broker', 'real_estate_office'].includes(form.role)) {
    profile.agentLicenseNumber = license;
    if (form.role === 'broker' || form.role === 'real_estate_office') profile.falLicenseNumber = license;
  }
  if (['lawyer', 'notary', 'legal_consultant'].includes(form.role)) profile.lawLicenseNumber = license;
  return {
    profile,
    continueTo: undefined,
    application: professionalApplication ? { requestedRole: form.role, falLicenseNumber: license } : undefined,
  };
}

type ProfileUpdateFields = {
  firstName: string;
  lastName?: string;
  role: string;
  roleOtherDescription?: string;
  brokerType?: string;
  falLicenseNumber?: string;
  falLicenseExpiry?: string;
  licenseIssueDate?: string;
  commercialRegistrationNumber?: string;
  lawLicenseNumber?: string;
  city?: string;
  country?: string;
};

// The regular profile form deliberately permits an empty last name.
export function profileUpdatePlan(currentRole: string, fields: ProfileUpdateFields, destination = '') {
  if (!fields.firstName.trim()) throw new ProfileCompletionError('names_required');
  if (destination) return providerContinuation(currentRole, fields, destination);
  const action = profileRoleAction(currentRole, fields.role);
  if (action === 'contact') throw new ProfileCompletionError('role_requires_contact');
  const license = fields.falLicenseNumber?.trim();
  const brokerage = ['agent', 'broker', 'real_estate_office'].includes(fields.role);
  if (brokerage && !license) throw new ProfileCompletionError('license_required');
  const profile = brokerageEvidence(fields);
  if (brokerage && license) {
    profile.falLicenseNumber = license;
    if (fields.falLicenseExpiry) profile.falLicenseExpiry = fields.falLicenseExpiry;
  }
  if (['lawyer', 'notary', 'legal_consultant'].includes(fields.role) && fields.lawLicenseNumber) {
    profile.lawLicenseNumber = fields.lawLicenseNumber.trim();
  }
  if ((brokerage || profile.lawLicenseNumber) && fields.licenseIssueDate) profile.licenseIssueDate = fields.licenseIssueDate;
  if (['real_estate_office', 'engineering_office'].includes(fields.role) && fields.commercialRegistrationNumber) {
    profile.commercialRegistrationNumber = fields.commercialRegistrationNumber.trim();
  }
  for (const key of ['firstName', 'lastName', 'roleOtherDescription', 'city', 'country'] as const) {
    const value = fields[key];
    if (typeof value !== 'string') continue;
    profile[key] = value;
  }
  profile.role = action === 'apply' ? currentRole : fields.role;
  return {
    profile,
    continueTo: undefined,
    application: action === 'apply' ? { requestedRole: fields.role, falLicenseNumber: license! } : undefined,
  };
}
