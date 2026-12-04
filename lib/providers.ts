import api from "@/lib/api";
export { serviceTree } from "./service-navigation";

export type DeliveryMode = "online" | "in_person";
export type ProviderDestination = "services" | "marketing" | "legal";
export type ProviderActivationState =
  | "pending_review"
  | "rejected"
  | "suspended"
  | "identity_required"
  | "payment_required"
  | "active";
export type ProviderSource = "invitation" | "public";
export type InvitationDeliveryStatus = "queued" | "sending" | "sent" | "failed";

export interface ServiceGrant {
  category: string;
  service: string;
}

export interface ProviderProfile {
  onboardingVersion?: 2;
  applicationId?: string;
  source?: ProviderSource;
  destination?: ProviderDestination;
  requestedServices?: ServiceGrant[];
  services?: ServiceGrant[];
  activationFee?: number;
  activationInvoiceId?: string;
  activationPaidAt?: string;
  identityVerified?: boolean;
  activationState?: ProviderActivationState;
  effectiveCommissionPercent?: number | null;
  registrationAnswers?: Record<string, string>;
  registrationFields?: { id: string; label: string }[];
  specializationId?: string;
  specializationTitle?: string;
  archivedAt?: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  kind: "general" | "notary";
  city: string;
  deliveryModes: DeliveryMode[];
  requestedCategories: string[];
  categories: string[];
  licenseNumber?: string;
  licenseDocument?: string;
  /** Gregorian calendar dates (YYYY-MM-DD); absent on legacy profiles. */
  licenseIssueDate?: string;
  licenseExpiryDate?: string;
  notes?: string;
  reviewNote?: string;
  agreementType?: "fixed" | "percentage";
  agreementValue?: number | null;
  minOffer?: number;
  maxOffer?: number;
}

export interface ProviderRegistrationField {
  id: string;
  label: string;
  required: boolean;
  enabled: boolean;
  type: "text" | "textarea" | "number";
  categories: string[];
}

export interface ProviderSpecialization {
  id: string;
  title: string;
  categories: string[];
  enabled: boolean;
}

export interface ProviderUser {
  isActive?: boolean;
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  providerProfile: ProviderProfile;
}

export interface DepartmentProviderMember {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  providerProfile: Partial<ProviderProfile>;
}

export interface ProviderOffer {
  providerId: string;
  amount: number;
  deliveryMode: DeliveryMode;
  note?: string;
  commission?: number;
  commissionPercent?: number | null;
  netEarnings?: number;
  createdAt: string;
}

export interface ProviderOpportunity {
  id: string;
  category: string;
  serviceType: string;
  serviceCategory?: string;
  city: string;
  district?: string;
  quantity: number;
  description?: string;
  canOffer?: boolean;
  ownOffer?: ProviderOffer | null;
  availableDeliveryModes?: DeliveryMode[];
  metadata?: {
    providerSelection?: {
      providerId: string;
      deliveryMode: DeliveryMode;
      amount: number;
      platformFee: number;
      commissionPercent?: number;
      netEarnings?: number;
    };
  };
}

export const deliveryLabel = (value: DeliveryMode, ar = true) =>
  value === "online" ? (ar ? "أونلاين" : "Online") : ar ? "حضوري" : "In person";

export const providerDestinationLabel = (
  value: ProviderDestination,
  ar = true,
) =>
  ({
    services: ar ? "الخدمات العامة" : "General Services",
    marketing: ar ? "التسويق العقاري" : "Marketing",
    legal: ar ? "الخدمات القانونية" : "Legal",
  })[value];

export const providerStatus = (value: ProviderProfile["status"], ar = true) =>
  ({
    pending: ar ? "قيد المراجعة" : "Pending review",
    approved: ar ? "معتمد" : "Approved",
    rejected: ar ? "مرفوض" : "Rejected",
    suspended: ar ? "معلق" : "Suspended",
  })[value];

export const providerActivationStateLabel = (
  value: ProviderActivationState,
  ar = true,
) =>
  ({
    pending_review: ar ? "قيد مراجعة الإدارة" : "Pending admin review",
    rejected: ar ? "مرفوض" : "Rejected",
    suspended: ar ? "معلق" : "Suspended",
    identity_required: ar
      ? "تمت الموافقة — مطلوب توثيق نفاذ"
      : "Approved — Nafath identity required",
    payment_required: ar
      ? "تمت الموافقة — بانتظار سداد رسوم التفعيل"
      : "Approved — awaiting payment",
    active: ar ? "مفعّل ونشط" : "Active",
  })[value];

export function providerError(error: unknown, fallback: string) {
  const data = (
    error as { response?: { data?: { message?: string | string[] } } }
  )?.response?.data;
  return Array.isArray(data?.message)
    ? data.message.join("، ")
    : typeof data?.message === "string"
      ? data.message
      : fallback;
}

export interface ProviderInvitation {
  id: string;
  email: string;
  destination: ProviderDestination;
  requestedCategories?: string[];
  requestedServices?: ServiceGrant[];
  expiresAt: string;
  deliveryStatus: InvitationDeliveryStatus;
  token?: string;
  createdAt?: string;
  sentAt?: string | null;
  acceptedAt?: string | null;
  lastError?: string | null;
}

export interface ProviderInvitationValidation {
  valid: boolean;
  expiresAt?: string;
  destination?: ProviderDestination;
  requestedCategories?: string[];
  requestedServices?: ServiceGrant[];
}

export interface ProviderInvitationCreateInput {
  email: string;
  destination: ProviderDestination;
  requestedCategories?: string[];
  requestedServices?: ServiceGrant[];
}

export type ProviderApplyInput = Partial<ProviderProfile> & {
  invitationToken?: string;
  destination?: ProviderDestination;
  requestedServices?: ServiceGrant[];
};

export interface ProviderReviewInput {
  status: ProviderProfile["status"];
  destination?: ProviderDestination;
  categories?: string[];
  services?: ServiceGrant[];
  agreementType?: "fixed" | "percentage";
  agreementValue?: number | null;
  minOffer?: number;
  maxOffer?: number;
  activationFee?: number;
  reviewNote?: string;
}

export interface ProviderControls {
  notaryPlatformFee: number | null;
  onlineAllCities: boolean;
  defaultCommissionPercent?: number;
}

export const providerApi = {
  createInvitation: (input: ProviderInvitationCreateInput) =>
    api.post<ProviderInvitation>("/service-providers/invitations", input),
  listInvitations: (page = 1) =>
    api.get<{ items: ProviderInvitation[]; total: number; page: number }>(
      "/service-providers/invitations",
      { params: { page } },
    ),
  resendInvitation: (id: string) =>
    api.post<ProviderInvitation>(`/service-providers/invitations/${id}/resend`),
  validateInvitation: (token: string) =>
    api.get<ProviderInvitationValidation>(
      "/service-providers/invitations/validate",
      { params: { token } },
    ),
  registrationFields: () =>
    api.get<ProviderRegistrationField[]>("/service-providers/registration-fields"),
  saveRegistrationFields: (items: ProviderRegistrationField[]) =>
    api.put<ProviderRegistrationField[]>(
      "/service-providers/registration-fields",
      { items },
    ),
  specializations: () =>
    api.get<ProviderSpecialization[]>("/service-providers/specializations"),
  saveSpecializations: (items: ProviderSpecialization[]) =>
    api.put<ProviderSpecialization[]>("/service-providers/specializations", {
      items,
    }),
  accountAction: (id: string, action: "activate" | "restrict" | "archive") =>
    api.put(`/service-providers/${id}/account`, { action }),
  notice: (id: string, message: string) =>
    api.post(`/service-providers/${id}/notice`, { message }),
  mine: () => api.get<ProviderProfile | null>("/service-providers/me"),
  apply: (input: ProviderApplyInput) =>
    api.post<ProviderProfile>("/service-providers/apply", input),
  list: (page: number) =>
    api.get<{ items: ProviderUser[]; total: number }>("/service-providers", {
      params: { page },
    }),
  review: (id: string, input: ProviderReviewInput) =>
    api.put<ProviderProfile>(`/service-providers/${id}/review`, input),
  createActivationInvoice: (
    id: string,
    input: { amount: number; description?: string },
  ) =>
    api.post<{ invoiceId: string; total: number }>(
      `/service-providers/${id}/activation-invoice`,
      input,
    ),
  controls: () => api.get<ProviderControls>("/service-providers/controls"),
  saveControls: (input: {
    notaryPlatformFee?: number;
    onlineAllCities: boolean;
    defaultCommissionPercent?: number;
  }) => api.put("/service-providers/controls", input),
  opportunities: (
    page: number,
    filter: {
      category?: string;
      service?: string;
      scope?: ProviderDestination;
    } = {},
  ) =>
    api.get<{ items: ProviderOpportunity[]; total: number }>(
      "/service-providers/opportunities",
      { params: { page, ...filter } },
    ),
  departmentMembers: (destination: "marketing" | "legal", page = 1) =>
    api.get<{
      items: DepartmentProviderMember[];
      total: number;
      page: number;
    }>("/service-providers/department-members", {
      params: { destination, page },
    }),
  offer: (
    id: string,
    input: { amount: number; deliveryMode: DeliveryMode; note: string },
  ) => api.post<ProviderOffer>(`/service-providers/requests/${id}/offers`, input),
  offers: (id: string) =>
    api.get<{
      offers: ProviderOffer[];
      selection: {
        providerId: string;
        amount: number;
        platformFee: number;
      } | null;
    }>(`/service-providers/requests/${id}/offers`),
  assign: (id: string, providerId: string) =>
    api.put(`/service-providers/requests/${id}/assign/${providerId}`),
  contact: (id: string) =>
    api.get<{ unlocked: boolean; phone: string | null; name?: string }>(
      `/service-providers/requests/${id}/contact`,
    ),
  myRequests: (page: number) =>
    api.get<{ items: ProviderOpportunity[]; total: number }>(
      "/service-providers/my-requests",
      { params: { page } },
    ),
};
