import { loginHref } from "./auth-navigation";
import axios, { AxiosRequestConfig } from 'axios';
import type { GeideaSession, GeideaPaymentTarget, GeideaVerification } from '@/lib/geidea';
import { 
  ApiResponse, 
  CreateOfferDto, 
  UpdateOfferDto, 
  Offer, 
  FindAllParams, 
  CreateOrderDto, 
  Order,
  CreateBookingDto,
  Booking,
  CreatePropertyDto,
  Property,
  CreateUnitDto,
  Unit,
  CreateTenantDto,
  TenantProfile,
  CreateLeaseDto,
  Lease,
  CreatePaymentDto,
  Payment,
  MaintenanceRequest,
  CreateSubscriptionDto,
  UpdateSubscriptionDto,
  CancelSubscriptionDto,
  Subscription
} from '@/types/api';

export type Opinion = {
  id: string;
  name: string;
  email?: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CustomerServiceFaq = {
  id: string;
  categoryAr: string;
  categoryEn: string;
  categoryId?: string | null;
  questionAr: string;
  answerAr: string;
  questionEn: string;
  answerEn: string;
  sortOrder: number;
  color?: string | null;
  fontSize?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerServiceFaqCategory = {
  id: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type CustomerServiceFeedback = {
  registrationNumber?: string;
  complaintNumber?: string | null;
  closureNumber?: string | null;
  closedAt?: string | null;
  id: string;
  name: string;
  contactMethod: 'email' | 'phone';
  email?: string | null;
  phoneNumber?: string | null;
  question: string;
  type?: 'complaint' | 'inquiry' | 'suggestion';
  adminReply?: string | null;
  adminRepliedAt?: string | null;
  adminRepliedById?: string | null;
  userReply?: string | null;
  userRepliedAt?: string | null;
  userId?: string | null;
  pagePath?: string | null;
  status: 'new' | 'replied' | 'customer_replied' | 'resolved';
  createdAt: string;
  updatedAt: string;
  resolvedUser?: any;
};

export type OfferReport = {
  id: string;
  reason: string;
  message?: string | null;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  adminNote?: string | null;
  offerId: string;
  reporterId?: string | null;
  handledById?: string | null;
  offer?: any;
  reporter?: any;
  createdAt: string;
  updatedAt: string;
};

export type InfoTab = {
  isVisible?: boolean;
  id: string;
  key: string;
  titleAr: string;
  titleEn: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type InfoBlock = {
  id: string;
  tabId: string;
  labelAr: string;
  labelEn: string;
  textAr: string;
  textEn: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export const getApiUrl = () => {
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `${window.location.origin}/api`;
  }
  let url = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3030/api';
  if (url && !url.startsWith('http') && !url.startsWith('https')) {
    url = `https://${url}`;
  }
  // Normalize trailing slash
  url = url.replace(/\/+$/, '');
  // Ensure global prefix (/api) exists (Nest setsGlobalPrefix('api'))
  if (!url.endsWith('/api')) {
    url = `${url}/api`;
  }
  return url;
};

export const getWsUrl = () => {
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }
  return process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3030';
};

const API_URL = getApiUrl();

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  (config) => { 
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      config.baseURL = `${window.location.origin}/api`;
    }
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.data?.code === 'NAFATH_VERIFICATION_REQUIRED') {
      const ar = document.documentElement.lang !== 'en';
      error.response.data.message = ar ? 'يمكنك التصفح وحفظ بياناتك. يُرجى توثيق حسابك عبر نفاذ لطلب الخدمات أو تقديمها.' : 'You can browse and save your profile. Verify your account through Nafath to request or provide services.';
      window.dispatchEvent(new Event('nafath-verification-required'));
    }
    if (error.response?.data?.code === 'LICENSE_REVIEW_REQUIRED') {
      error.response.data.message = document.documentElement.lang !== 'en' ? 'تنفيذ الخدمات معلق بسبب حالة الرخصة. يمكنك التصفح وتحديث ملفك الشخصي ومراجعة إشعاراتك لمعرفة السبب.' : 'Service actions are suspended because of your license status. You can browse and update your profile; check notifications for the reason.';
    }
    if (error.response?.status === 401) {
      // Handle unauthorized
      localStorage.removeItem('token');
      if (!['/login','/verify-otp'].includes(window.location.pathname)) window.location.href = loginHref(window.location.pathname + window.location.search);
    }
    return Promise.reject(error);
  }
);

// Offers API
export const offersApi = {
  // Create new offer
  create: (data: CreateOfferDto): Promise<ApiResponse<Offer>> =>
    api.post('/offers', data),

  // Get all offers with filters
  findAll: (params?: FindAllParams): Promise<ApiResponse<Offer[]>> =>
    api.get('/offers', { params }),

  // Search offers
  search: (query: string): Promise<ApiResponse<Offer[]>> =>
    api.get('/offers/search', { params: { q: query } }),

  // Get single offer
  findOne: (id: string): Promise<ApiResponse<Offer>> =>
    api.get(`/offers/${id}`),

  // Update offer
  update: (id: string, data: UpdateOfferDto): Promise<ApiResponse<Offer>> =>
    api.patch(`/offers/${id}`, data),

  // Update offer status
  updateStatus: (id: string, status: string): Promise<ApiResponse<Offer>> =>
    api.patch(`/offers/${id}/status`, { status }),

  // Soft delete (deactivate) offer
  // Soft delete (deactivate) offer
  remove: (id: string): Promise<ApiResponse<Offer>> =>
    api.delete(`/offers/${id}`),
  
  // Get my offers
  findMyOffers: (): Promise<ApiResponse<Offer[]>> =>
    api.get('/offers/my-offers'),

  // Hard delete offer (admin only)
  delete: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/offers/${id}/hard`),

  // Admin: Update any offer status
  adminUpdateStatus: (id: string, status: string): Promise<ApiResponse<Offer>> =>
    api.patch(`/offers/${id}/status`, { status }),

  // Admin: Hide/show offer without deleting
  setActive: (id: string, isActive: boolean): Promise<ApiResponse<Offer>> =>
    api.patch(`/offers/${id}/active`, { isActive }),

  // Upload media files
  uploadMedia: (id: string, files: File[]): Promise<ApiResponse<Offer>> => {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    return api.post(`/offers/${id}/upload/media`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Upload 3D videos
  upload3DVideos: (id: string, files: File[]): Promise<ApiResponse<Offer>> => {
    const formData = new FormData();
    files.forEach(file => formData.append('videos', file));
    return api.post(`/offers/${id}/upload/3d-videos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Get filtered offers
  getFilteredOffers: (filters: FindAllParams): Promise<ApiResponse<Offer[]>> =>
    api.get('/offers/filter', { params: filters }),

  // Create Purchase Request
  createPurchase: (id: string): Promise<ApiResponse<any>> =>
    api.post(`/offers/${id}/purchase`),

  // Create Visit Request
  createVisit: (id: string, data: any): Promise<ApiResponse<any>> =>
    api.post(`/offers/${id}/visit`, data),

  // Increment view count
  incrementViews: (id: string): Promise<void> =>
    api.post(`/offers/${id}/view`),

  report: (id: string, data: { reason: string; message?: string }): Promise<ApiResponse<OfferReport>> =>
    api.post(`/offers/${id}/reports`, data),

  getReports: (status?: string): Promise<ApiResponse<OfferReport[]>> =>
    api.get('/offers/reports', { params: status && status !== 'all' ? { status } : undefined }),

  updateReport: (id: string, data: { status?: string; adminNote?: string; stopOffer?: boolean }): Promise<ApiResponse<OfferReport>> =>
    api.patch(`/offers/reports/${id}`, data),
};

export const customerServiceFaqApi = {
  list: (): Promise<{ success: boolean; data: CustomerServiceFaq[] }> =>
    api.get('/customer-service/faqs').then((r) => r.data),

  create: (data: Omit<CustomerServiceFaq, 'id' | 'createdAt' | 'updatedAt'>): Promise<{ success: boolean; data: CustomerServiceFaq }> =>
    api.post('/customer-service/faqs', data).then((r) => r.data),

  update: (id: string, data: Partial<Omit<CustomerServiceFaq, 'id' | 'createdAt' | 'updatedAt'>>): Promise<{ success: boolean; data: CustomerServiceFaq }> =>
    api.patch(`/customer-service/faqs/${id}`, data).then((r) => r.data),

  remove: (id: string): Promise<{ success: boolean }> =>
    api.delete(`/customer-service/faqs/${id}`).then((r) => r.data),

  resetDefaults: (): Promise<{ success: boolean; data: CustomerServiceFaq[] }> =>
    api.post('/customer-service/faqs/reset-defaults', {}).then((r) => r.data),

  reorder: (categoryId: string, ids: string[]): Promise<{ success: boolean; data: CustomerServiceFaq[] }> =>
    api.post(`/customer-service/faqs/reorder/${categoryId}`, { ids }).then((r) => r.data),
};

export const customerServiceFaqCategoryApi = {
  list: (): Promise<{ success: boolean; data: CustomerServiceFaqCategory[] }> =>
    api.get('/customer-service/faq-categories').then((r) => r.data),

  create: (data: { nameAr: string; nameEn: string; sortOrder?: number }): Promise<{ success: boolean; data: CustomerServiceFaqCategory }> =>
    api.post('/customer-service/faq-categories', data).then((r) => r.data),

  update: (id: string, data: Partial<{ nameAr: string; nameEn: string; sortOrder: number }>): Promise<{ success: boolean; data: CustomerServiceFaqCategory }> =>
    api.patch(`/customer-service/faq-categories/${id}`, data).then((r) => r.data),

  remove: (id: string): Promise<{ success: boolean }> =>
    api.delete(`/customer-service/faq-categories/${id}`).then((r) => r.data),

  reorder: (ids: string[]): Promise<{ success: boolean; data: CustomerServiceFaqCategory[] }> =>
    api.post('/customer-service/faq-categories/reorder', { ids }).then((r) => r.data),
};

export const customerServiceFeedbackApi = {
  create: (data: {
    name: string;
    contactMethod: 'email' | 'phone';
    email?: string;
    phoneNumber?: string;
    question: string;
    type?: 'complaint' | 'inquiry' | 'suggestion';
    pagePath?: string;
  }): Promise<{ success: boolean; data: CustomerServiceFeedback }> =>
    api.post('/customer-service/feedback', data).then((r) => r.data),

  list: (): Promise<{ success: boolean; data: CustomerServiceFeedback[] }> =>
    api.get('/customer-service/feedback').then((r) => r.data),

  listMine: (): Promise<{ success: boolean; data: CustomerServiceFeedback[] }> =>
    api.get('/customer-service/feedback/my').then((r) => r.data),

  updateStatus: (id: string, status: 'new' | 'replied' | 'customer_replied' | 'resolved'): Promise<{ success: boolean; data: CustomerServiceFeedback }> =>
    api.patch(`/customer-service/feedback/${id}`, { status }).then((r) => r.data),

  replyAsAdmin: (id: string, reply: string): Promise<{ success: boolean; data: CustomerServiceFeedback }> =>
    api.patch(`/customer-service/feedback/${id}/admin-reply`, { reply }).then((r) => r.data),

  replyAsUser: (id: string, reply: string): Promise<{ success: boolean; data: CustomerServiceFeedback }> =>
    api.patch(`/customer-service/feedback/${id}/user-reply`, { reply }).then((r) => r.data),

  remove: (id: string): Promise<{ success: boolean }> =>
    api.delete(`/customer-service/feedback/${id}`).then((r) => r.data),
};

export const infoContentApi = {
  getAll: (): Promise<{ success: boolean; data: { tabs: InfoTab[]; blocks: InfoBlock[] } }> =>
    api.get('/info-content').then((r) => r.data),

  getAdmin: (): Promise<{ success: boolean; data: { tabs: InfoTab[]; blocks: InfoBlock[] } }> =>
    api.get('/info-content/admin').then((r) => r.data),
  setVisibility: (target: 'terms' | 'intellectual-property' | 'all', visible: boolean): Promise<{ success: boolean }> =>
    api.patch('/info-content/visibility', { target, visible }).then((r) => r.data),

  resetDefaults: (): Promise<{ success: boolean; data: { tabs: InfoTab[]; blocks: InfoBlock[] } }> =>
    api.post('/info-content/reset-defaults', {}).then((r) => r.data),

  createTab: (data: { key: string; titleAr: string; titleEn: string; sortOrder?: number }): Promise<{ success: boolean; data: InfoTab }> =>
    api.post('/info-content/tabs', data).then((r) => r.data),
  updateTab: (id: string, data: Partial<{ key: string; titleAr: string; titleEn: string; sortOrder: number }>): Promise<{ success: boolean; data: InfoTab }> =>
    api.patch(`/info-content/tabs/${id}`, data).then((r) => r.data),
  deleteTab: (id: string): Promise<{ success: boolean }> =>
    api.delete(`/info-content/tabs/${id}`).then((r) => r.data),
  reorderTabs: (ids: string[]): Promise<{ success: boolean; data: { tabs: InfoTab[]; blocks: InfoBlock[] } }> =>
    api.post('/info-content/tabs/reorder', { ids }).then((r) => r.data),

  createBlock: (data: { tabId: string; labelAr: string; labelEn: string; textAr: string; textEn: string; sortOrder?: number }): Promise<{ success: boolean; data: InfoBlock }> =>
    api.post('/info-content/blocks', data).then((r) => r.data),
  updateBlock: (id: string, data: Partial<{ tabId: string; labelAr: string; labelEn: string; textAr: string; textEn: string; sortOrder: number }>): Promise<{ success: boolean; data: InfoBlock }> =>
    api.patch(`/info-content/blocks/${id}`, data).then((r) => r.data),
  deleteBlock: (id: string): Promise<{ success: boolean }> =>
    api.delete(`/info-content/blocks/${id}`).then((r) => r.data),
  reorderBlocks: (tabId: string, ids: string[]): Promise<{ success: boolean; data: { tabs: InfoTab[]; blocks: InfoBlock[] } }> =>
    api.post(`/info-content/blocks/reorder/${tabId}`, { ids }).then((r) => r.data),
};

export const opinionApi = {
  create: (data: { name: string; email?: string; message: string }): Promise<Opinion> =>
    api.post('/opinions', data).then((r) => r.data),
  
  findAll: (): Promise<Opinion[]> =>
    api.get('/opinions').then((r) => r.data),
    
  markAsRead: (id: string): Promise<Opinion> =>
    api.patch(`/opinions/${id}/read`).then((r) => r.data),
};


export const ordersApi = {
  create: (data: CreateOrderDto): Promise<ApiResponse<Order>> =>
    api.post('/orders', data),
    
  findAll: (): Promise<ApiResponse<Order[]>> =>
    api.get('/orders'),

  findMyOrders: (): Promise<ApiResponse<Order[]>> =>
    api.get('/orders/my-orders'),
    
  findOne: (id: string): Promise<ApiResponse<Order>> =>
    api.get(`/orders/${id}`),

  delete: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/orders/${id}`),

  update: (id: string, data: any): Promise<ApiResponse<Order>> =>
    api.patch(`/orders/${id}`, data),

  assign: (id: string, assignedToId: string | null): Promise<ApiResponse<Order>> =>
    api.patch(`/orders/${id}/assign`, { assignedToId }),

  updateStatus: (id: string, status: string): Promise<ApiResponse<Order>> =>
    api.patch(`/orders/${id}/status`, { status }),
};

export const usersApi = {
  findAll: (): Promise<ApiResponse<any[]>> =>
    api.get('/user'),

  findOne: (id: string): Promise<ApiResponse<any>> =>
    api.get(`/user/${id}`),

  getOverview: (id: string): Promise<ApiResponse<any>> =>
    api.get(`/user/${id}/overview`),
    
  create: (data: any): Promise<ApiResponse<any>> =>
    api.post('/user', data),
};

export const bookingsApi = {
  create: (data: CreateBookingDto): Promise<ApiResponse<Booking>> =>
    api.post('/booking', data),
    
  findAll: (): Promise<ApiResponse<Booking[]>> =>
    api.get('/booking'),
    
  findIncoming: (): Promise<ApiResponse<Booking[]>> =>
    api.get('/booking/incoming'),

  getUserBookings: (userId: string): Promise<ApiResponse<Booking[]>> =>
    api.get(`/booking/user/${userId}`),

  getOfferBookings: (offerId: string): Promise<ApiResponse<Booking[]>> =>
    api.get(`/booking/offer/${offerId}`),
};

export const propertiesApi = {
  // Properties
  create: (data: CreatePropertyDto): Promise<ApiResponse<Property>> =>
    api.post('/properties', data),

  findAll: (ownerId?: string): Promise<ApiResponse<Property[]>> =>
    api.get('/properties', { params: { ownerId } }),

  findOne: (id: string): Promise<ApiResponse<Property>> =>
    api.get(`/properties/${id}`),

  update: (id: string, data: Partial<CreatePropertyDto>): Promise<ApiResponse<Property>> =>
    api.patch(`/properties/${id}`, data),

  delete: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/properties/${id}`),

  // Units
  createUnit: (data: CreateUnitDto): Promise<ApiResponse<Unit>> =>
    api.post('/properties/units', data),

  getUnits: (propertyId: string): Promise<ApiResponse<Unit[]>> =>
    api.get(`/properties/${propertyId}/units`),

  updateUnit: (id: string, data: Partial<CreateUnitDto>): Promise<ApiResponse<Unit>> =>
    api.patch(`/properties/units/${id}`, data),

  // Tenants
  createTenant: (data: CreateTenantDto): Promise<ApiResponse<TenantProfile>> =>
    api.post('/properties/tenants', data),

  getTenants: (ownerId?: string): Promise<ApiResponse<TenantProfile[]>> =>
    api.get('/properties/tenants/all', { params: { ownerId } }),

  updateTenant: (id: string, data: Partial<CreateTenantDto>): Promise<ApiResponse<TenantProfile>> =>
    api.patch(`/properties/tenants/${id}`, data),

  deleteTenant: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/properties/tenants/${id}`),

  // Leases
  createLease: (data: CreateLeaseDto): Promise<ApiResponse<Lease>> =>
    api.post('/properties/leases', data),

  getLeases: (ownerId?: string): Promise<ApiResponse<Lease[]>> =>
    api.get('/properties/leases/all', { params: { ownerId } }),

  updateLease: (id: string, data: Partial<CreateLeaseDto>): Promise<ApiResponse<Lease>> =>
    api.patch(`/properties/leases/${id}`, data),

  deleteLease: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/properties/leases/${id}`),

  // Payments
  createPayment: (data: CreatePaymentDto): Promise<ApiResponse<Payment>> =>
    api.post('/properties/payments', data),

  getPayments: (ownerId?: string): Promise<ApiResponse<Payment[]>> =>
    api.get('/properties/payments/all', { params: { ownerId } }),

  updatePayment: (id: string, data: Partial<CreatePaymentDto>): Promise<ApiResponse<Payment>> =>
    api.patch(`/properties/payments/${id}`, data),

  deletePayment: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/properties/payments/${id}`),

  getMaintenanceLogs: (ownerId?: string): Promise<ApiResponse<MaintenanceRequest[]>> =>
    api.get('/properties/maintenance/all', { params: { ownerId } }),

  createMaintenanceLog: (data: Partial<MaintenanceRequest>): Promise<ApiResponse<MaintenanceRequest>> =>
    api.post('/properties/maintenance', data),

  updateMaintenanceLog: (id: string, data: Partial<MaintenanceRequest>): Promise<ApiResponse<MaintenanceRequest>> =>
    api.patch(`/properties/maintenance/${id}`, data),

  deleteMaintenanceLog: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/properties/maintenance/${id}`),
};

// File upload helper
export const uploadFile = async (file: File, type: 'media' | 'check' | 'document'): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post(`/upload/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return response.data.url;
};

// Utility function to convert frontend form data to API format
export const prepareOfferData = (formData: any): CreateOfferDto => {
  return {
    propertyType: formData.propertyType,
    length: formData.length ? parseFloat(formData.length) : undefined,
    width: formData.width ? parseFloat(formData.width) : undefined,
    area: parseFloat(formData.area),
    propertyAge: formData.propertyAge,
    direction: formData.direction,
    price: parseFloat(formData.price),
    city: formData.city,
    neighborhood: formData.neighborhood,
    streetWidth: formData.streetWidth ? parseFloat(formData.streetWidth) : undefined,
    deedType: formData.deedType,
    propertyCondition: formData.propertyCondition,
    rooms: formData.rooms ? parseInt(formData.rooms) : undefined,
    bathrooms: formData.bathrooms ? parseInt(formData.bathrooms) : undefined,
    livingRooms: formData.livingRooms ? parseInt(formData.livingRooms) : undefined,
    kitchens: formData.kitchens ? parseInt(formData.kitchens) : undefined,
    floors: formData.floors ? parseInt(formData.floors) : undefined,
    apartments: formData.apartments ? parseInt(formData.apartments) : undefined,
    hasMaidRoom: formData.hasMaidRoom === 'نعم',
    hasRoof: formData.hasRoof === 'نعم',
    hasExternalAnnex: formData.hasExternalAnnex === 'نعم',
    buildingArea: formData.buildingArea ? parseFloat(formData.buildingArea) : undefined,
    hasGarage: formData.hasGarage === 'نعم',
    hasPool: formData.hasPool === 'نعم',
    hasElevator: formData.hasElevator === 'نعم',
    furnitureStatus: formData.furnitureStatus,
    additionalNotes: formData.additionalNotes,
    propertyDocuments: [], // Will be populated after file upload
    checkImage: '', // Will be populated after file upload
    mediaFiles: [], // Will be populated after file upload
    threeDVideos: [], // Will be populated after file upload
    video3d: formData.video3d || undefined,
    locationUrl: formData.locationUrl || undefined,
    dealType: formData.dealType || undefined,
    mainCategory: formData.mainCategory || undefined,
    status: 'draft',
  };
};

export const subscriptionsApi = {
  create: (data: CreateSubscriptionDto): Promise<ApiResponse<Subscription>> =>
    api.post('/subscriptions', data),

  findAll: (): Promise<ApiResponse<Subscription[]>> =>
    api.get('/subscriptions'),

  findMySubscriptions: (): Promise<ApiResponse<Subscription[]>> =>
    api.get('/subscriptions/my'),

  findActiveSubscriptions: (): Promise<ApiResponse<Subscription[]>> =>
    api.get('/subscriptions/my/active'),

  findOne: (id: string): Promise<ApiResponse<Subscription>> =>
    api.get(`/subscriptions/${id}`),

  update: (id: string, data: UpdateSubscriptionDto): Promise<ApiResponse<Subscription>> =>
    api.put(`/subscriptions/${id}`, data),

  cancel: (id: string, data: CancelSubscriptionDto): Promise<ApiResponse<Subscription>> =>
    api.delete(`/subscriptions/${id}`, { data }),

  activate: (id: string): Promise<ApiResponse<Subscription>> =>
    api.post(`/subscriptions/${id}/activate`),

  getByProperty: (propertyId: string): Promise<ApiResponse<Subscription[]>> =>
    api.get(`/subscriptions/property/${propertyId}`),

  getByUnit: (unitId: string): Promise<ApiResponse<Subscription[]>> =>
    api.get(`/subscriptions/unit/${unitId}`),
};

export const geideaApi = {
  createSession: (data: GeideaPaymentTarget & { language: 'ar' | 'en' }): Promise<ApiResponse<GeideaSession>> =>
    api.post('/payment/geidea/session', data),
  verifyOrder: (orderId: string): Promise<ApiResponse<GeideaVerification>> =>
    api.post('/payment/geidea/verify', { orderId }),
};

export const paylinkApi = {
  createInvoice: (data: { bookingId?: string; invoiceId?: string; subscriptionId?: string; customerMobile?: string }): Promise<ApiResponse<{ paymentUrl: string; transactionNo: string; orderNumber: string; amount?: number }>> =>
    api.post('/payment/paylink/invoice', data),
  createWalletTopup: (amount: number): Promise<ApiResponse<{ paymentUrl: string; transactionNo: string; orderNumber: string; amount?: number }>> =>
    api.post('/payment/paylink/wallet-topup', { amount }),
};

export const financialApi = {
  getWallet: (): Promise<ApiResponse<any>> =>
    api.get('/financial/my-wallet'),

  getInvoices: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/invoices/my'),

  getAllInvoices: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/invoices'),

  getUserInvoices: (userId: string): Promise<ApiResponse<any[]>> =>
    api.get(`/financial/invoices/user/${userId}`),

  getUserWallet: (userId: string): Promise<ApiResponse<any>> =>
    api.get(`/financial/wallet/user/${userId}`),

  createUserInvoice: (userId: string, data: { amount: number; referenceType?: string; referenceId?: string; description?: string; documentUrl?: string }): Promise<ApiResponse<any>> =>
    api.post(`/financial/invoices/user/${userId}`, data),

  updateInvoice: (id: string, data: { amount?: number; description?: string; status?: string; documentUrl?: string | null }): Promise<ApiResponse<any>> =>
    api.put(`/financial/invoices/${id}`, data),

  deleteInvoice: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/financial/invoices/${id}`),

  getCommissions: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/commissions/my'),

  getUserCommissions: (userId: string): Promise<ApiResponse<any[]>> =>
    api.get(`/financial/commissions/user/${userId}`),

  updateCommission: (id: string, data: { status?: string; finalCommissionAmount?: number; notes?: string; attachmentUrl?: string }): Promise<ApiResponse<any>> =>
    api.put(`/financial/commissions/${id}`, data),

  deleteCommission: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/financial/commissions/${id}`),

  getFiles: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/files/my'),

  getAllFiles: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/files'),

  getUserFiles: (userId: string): Promise<ApiResponse<any[]>> =>
    api.get(`/financial/files/user/${userId}`),

  updateInvoiceDocument: (id: string, documentUrl: string | null): Promise<ApiResponse<any>> =>
    api.put(`/financial/files/invoice/${id}`, { documentUrl }),

  removeCommissionAttachment: (id: string, url: string): Promise<ApiResponse<any>> =>
    api.delete(`/financial/files/commission/${id}/attachments`, { data: { url } }),

  uploadUserDocument: (userId: string, file: File, data?: { title?: string; description?: string; type?: string; folder?: string }): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('recipientId', userId);
    formData.append('title', data?.title || file.name);
    formData.append('description', data?.description || '');
    formData.append('type', data?.type || 'other');
    formData.append('folder', data?.folder || 'admin-wallet');
    formData.append('tags', JSON.stringify(['admin-wallet']));
    return api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getDashboardStats: (): Promise<ApiResponse<any>> =>
    api.get('/financial/dashboard'),

  getTransactions: (): Promise<ApiResponse<any[]>> =>
    api.get('/financial/transactions'),

  createTransaction: (data: any): Promise<ApiResponse<any>> =>
    api.post('/financial/transaction', data),

  updateTransaction: (id: string, data: any): Promise<ApiResponse<any>> =>
    api.put(`/financial/transactions/${id}`, data),

  deleteTransaction: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/financial/transactions/${id}`),

  exportTransactions: (params?: {
    type?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Promise<any> =>
    api.get('/financial/transactions/export', { params, responseType: 'blob' as any }),

  createInvoice: (data: { amount: number; referenceType?: string; referenceId?: string; description?: string }): Promise<ApiResponse<any>> =>
    api.post('/financial/invoices', data),

  generateScanReport: (data: { latitude: number; longitude: number; radius: number; mapImage?: string; locationName?: string }): Promise<ApiResponse<any>> =>
    api.post('/financial/scan-report', data),
    
  payInvoice: (id: string, paymentMethod: string): Promise<ApiResponse<any>> =>
    api.post(`/financial/invoices/${id}/pay`, { paymentMethod }),
};

export const commissionApi = {
  create: (data: any): Promise<ApiResponse<any>> =>
    api.post('/commissions', data),

  findMyCommissions: (params?: any): Promise<ApiResponse<any[]>> =>
    api.get('/commissions', { params }),

  findOne: (id: string): Promise<ApiResponse<any>> =>
    api.get(`/commissions/${id}`),

  update: (id: string, data: any): Promise<ApiResponse<any>> =>
    api.put(`/commissions/${id}`, data),

  delete: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/commissions/${id}`),

  submit: (id: string): Promise<ApiResponse<any>> =>
    api.post(`/commissions/${id}/submit`),
};

export const adminApi = {
  getPurchaseRequests: (): Promise<ApiResponse<any[]>> =>
    api.get('/admin/bookings/purchase'),

  getVisitRequests: (): Promise<ApiResponse<any[]>> =>
    api.get('/admin/bookings/visit'),

  getAllOrders: (): Promise<ApiResponse<any[]>> =>
    api.get('/admin/bookings/orders'),

  updatePurchaseStatus: (id: string, status: string): Promise<ApiResponse<any>> =>
    api.patch(`/admin/bookings/${id}/status-purchase`, { status }),

  updateVisitStatus: (id: string, status: string): Promise<ApiResponse<any>> =>
    api.patch(`/admin/bookings/${id}/status-visit`, { status }),

  assignAgent: (id: string, agentId: string): Promise<ApiResponse<any>> =>
    api.patch(`/admin/bookings/${id}/assign-agent`, { agentId }),
};

export const activitiesApi = {
  findAll: (limit?: number): Promise<ApiResponse<any[]>> =>
    api.get('/activities', { params: { limit } }),
    
  getRecent: (): Promise<ApiResponse<any[]>> =>
    api.get('/activities/recent'),
};

export const adminSubscriptionsApi = {
  findAll: (): Promise<ApiResponse<any[]>> =>
    api.get('/subscriptions'),
    
  create: (data: any): Promise<ApiResponse<any>> =>
    api.post('/subscriptions', data),
    
  activate: (id: string): Promise<ApiResponse<any>> =>
    api.post(`/subscriptions/${id}/activate`),
    
  cancel: (id: string, reason: string): Promise<ApiResponse<any>> =>
    api.delete(`/subscriptions/${id}`, { data: { cancellationReason: reason } }),
    
  update: (id: string, data: any): Promise<ApiResponse<any>> =>
    api.put(`/subscriptions/${id}`, data),

  delete: (id: string): Promise<ApiResponse<void>> =>
    api.delete(`/subscriptions/${id}/hard`),
};

export const packagesApi = {
  findAll: (): Promise<ApiResponse<any[]>> =>
    api.get('/management-packages'),
};

export default api;
