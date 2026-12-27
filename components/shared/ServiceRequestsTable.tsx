"use client";

import { Pagination } from "@/app/src/components/Pagination";
import { filterServiceRequests } from "@/lib/workspace-usability";
import ProviderRequestPanel from "@/components/providers/ProviderRequestPanel";
import { useState, useEffect, useCallback, useMemo, useRef, useId } from "react";
import { useRouter, usePathname } from "next/navigation";
import EmptyState from "@/components/kokonutui/empty-state";
import { Button } from "@/components/ui/button";
import { 
  Loader2, User, Calendar, 
  ExternalLink, Search, RotateCw,
  Briefcase, Mail, Phone, MapPin, X, CheckCircle,
  AlertCircle, CheckCircle2, MessageSquare, Trash2, Save
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { loadServiceRequestPages } from "@/lib/service-request-pages";
import { useAuth } from "@/hooks/useAuth";
import { getApiUrl } from "@/lib/api";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { SaudiRiyalAmount, SaudiRiyalSymbol } from "@/components/ui/saudi-riyal";

interface ServiceRequestsTableProps {
  title?: string;
  subtitle?: string;
  department?: 'marketing' | 'legal' | 'real_estate' | 'finance';
}


export default function ServiceRequestsTable({ title, subtitle, department }: ServiceRequestsTableProps) {

    const router = useRouter();
    const internal = usePathname().startsWith('/internal');
    const { t, language } = useLanguage();
    const { token } = useAuth();
    const confirmDialog = useConfirmDialog();
    
    const [requests, setRequests] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sortOrder, setSortOrder] = useState("newest");
    const [currentPage, setCurrentPage] = useState(1);
    const [loadError, setLoadError] = useState(false);
    const [serverTotal, setServerTotal] = useState(0);
    const activeRequest = useRef<AbortController | null>(null);
    const controlId = useId();
    const arUI = language === 'ar';
    const pageSize = 10;
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    
    // Pricing & Invoicing State
    const [invoicePrice, setInvoicePrice] = useState("");
    const [isSendingInvoice, setIsSendingInvoice] = useState(false);
    const [invoiceMessage, setInvoiceMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [statusValue, setStatusValue] = useState("pending");
    const [targetDepartmentValue, setTargetDepartmentValue] = useState("");
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchRequests = useCallback(async () => {
        if (!token) return;
        activeRequest.current?.abort();
        const controller = new AbortController();
        activeRequest.current = controller;
        setIsLoading(true);
        setLoadError(false);
        try {
            const deptParam = department ? `&department=${encodeURIComponent(department)}` : '';
            const items = await loadServiceRequestPages<any>(async params => {
                const response = await fetch(`${getApiUrl()}/service-requests?page=${params.page}&limit=${params.limit}${deptParam}`, {
                    headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
                });
                if (!response.ok) throw new Error('Request list unavailable');
                const data = await response.json();
                return {data:Array.isArray(data)?{items:data,totalPages:1}:data};
            }, false);
            if (!controller.signal.aborted) {setRequests(items);setServerTotal(items.length);}
        } catch {
            if (!controller.signal.aborted) setLoadError(true);
        } finally {
            if (!controller.signal.aborted) setIsLoading(false);
        }
    }, [token, department]);

    useEffect(() => {
        fetchRequests();
        return () => activeRequest.current?.abort();
    }, [fetchRequests]);

    const handleSendInvoice = async () => {
        if (!token || !selectedRequest || !invoicePrice) return;
        
        setIsSendingInvoice(true);
        setInvoiceMessage(null);
        
        try {
            const isDepartmentPricing = department === 'marketing' || department === 'legal';
            const endpoint = isDepartmentPricing
                ? `${getApiUrl()}/service-requests/${selectedRequest.id}/department-price`
                : `${getApiUrl()}/service-requests/${selectedRequest.id}/send-invoice`;
            const res = await fetch(endpoint, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    price: parseFloat(invoicePrice),
                    ...(isDepartmentPricing ? { deptSlug: department } : {}),
                })
            });

            if (res.ok) {
                setInvoiceMessage({ type: 'success', text: isDepartmentPricing ? 'تم إرسال السعر للعميل وظهر في محفظته' : 'تم إرسال الفاتورة بنجاح' });
                fetchRequests();
                // Optionally update the selected request locally so the UI updates without closing the modal
                setSelectedRequest({ ...selectedRequest, invoiceSent: true, clientDecision: 'accepted', price: invoicePrice, invoicePrice });
                setInvoicePrice("");
            } else {
                setInvoiceMessage({ type: 'error', text: 'حدث خطأ أثناء إرسال الفاتورة' });
            }
        } catch (error) {
            setInvoiceMessage({ type: 'error', text: 'حدث خطأ أثناء إرسال الفاتورة' });
        } finally {
            setIsSendingInvoice(false);
        }
    };

    const openDetails = (req: any) => {
        setSelectedRequest(req);
        setStatusValue(req.status || "pending");
        setTargetDepartmentValue(req.targetDepartment || "");
        setInvoicePrice(req.invoicePrice || req.price || "");
        setInvoiceMessage(null);
        setIsDetailsOpen(true);
    };

    const handleUpdateStatus = async () => {
        if (!token || !selectedRequest) return;
        setIsUpdatingStatus(true);
        try {
            const res = await fetch(`${getApiUrl()}/service-requests/${selectedRequest.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: statusValue, targetDepartment: targetDepartmentValue })
            });
            if (!res.ok) throw new Error('Failed to update status');
            await fetchRequests();
            setSelectedRequest({ ...selectedRequest, status: statusValue, targetDepartment: targetDepartmentValue });
            setInvoiceMessage({ type: 'success', text: 'تم تحديث حالة الطلب' });
        } catch {
            setInvoiceMessage({ type: 'error', text: 'تعذر تحديث حالة الطلب' });
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const handleDelete = async () => {
        if (!token || !selectedRequest) return;
        const ok = await confirmDialog({
            title: 'هل تريد حذف هذا الطلب؟',
            confirmLabel: 'حذف',
            cancelLabel: 'إلغاء',
            destructive: true,
        });
        if (!ok) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`${getApiUrl()}/service-requests/${selectedRequest.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to delete request');
            await fetchRequests();
            setIsDetailsOpen(false);
            setSelectedRequest(null);
        } catch {
            setInvoiceMessage({ type: 'error', text: 'تعذر حذف الطلب' });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleOpenChat = async () => {
        if (!token || !selectedRequest) return;
        try {
            const res = await fetch(`${getApiUrl()}/service-requests/${selectedRequest.id}/chat`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to open chat');
            const data = await res.json();
            router.push(`/chat/${data.chatRoomId}`);
        } catch {
            setInvoiceMessage({ type: 'error', text: 'تعذر فتح محادثة الطلب' });
        }
    };

    const getStatusBadge = (req: { clientDecision?: string | null; invoiceSent?: boolean; paymentStatus?: string; category?: string; targetDepartment?: string; status?: string }) => {
        let label = t(`legal.status.${req.status}`) || (req.paymentStatus === 'PAID' ? t('admin.trans.paid') : t('admin.trans.unpaid'));
        let variantClass = req.paymentStatus === 'PAID' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600';

        if (req.category === 'legal' || req.targetDepartment === 'legal' || req.targetDepartment === 'marketing') {
            if (req.clientDecision === 'accepted') {
                label = t('legal.decision.accepted');
                variantClass = 'bg-emerald-100 text-emerald-700';
            } else if (req.clientDecision === 'rejected') {
                label = t('legal.decision.rejected');
                variantClass = 'bg-rose-100 text-rose-700';
            } else if (req.invoiceSent) {
                label = t('legal.invoice.sent');
                variantClass = 'bg-blue-100 text-blue-700';
            }
        }
        return { label, variantClass };
    };

    const filteredRequests = useMemo(() => filterServiceRequests(requests, { query: searchQuery, department, status: statusFilter, order: sortOrder }), [requests, searchQuery, department, statusFilter, sortOrder]);
    const statuses = [...new Set(requests.map(request => String(request.status || 'pending')))];
    const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
    const page = Math.min(currentPage, totalPages);
    const visibleRequests = filteredRequests.slice((page - 1) * pageSize, page * pageSize);
    const resetFilters = () => { setSearchQuery(''); setStatusFilter('all'); setCurrentPage(1); };
    const displayDate = (value: string, pattern: string) => Number.isNaN(new Date(value).getTime()) ? '—' : format(new Date(value), pattern, { locale: language === 'ar' ? ar : undefined });


    return (
        <div data-service-requests className="space-y-6">
            {(title || subtitle) && (
                <div className="px-4 space-y-1">
                    {title && <h2 className="text-xl sm:text-2xl font-black text-slate-900">{title}</h2>}
                    {subtitle && (
                        <p className="text-muted-foreground dark:text-slate-500 font-medium flex items-center gap-2 text-sm">
                            <Briefcase className="w-4 h-4 text-muted-foreground dark:text-slate-400" />
                            {subtitle}
                        </p>
                    )}
                </div>
            )}

            <div className="workspace-request-controls px-4">
                <div className="min-w-0 flex-1 basis-64">
                    <label htmlFor={`requests-search-${controlId}`}>{arUI ? 'البحث في الطلبات' : 'Search requests'}</label>
                    <div className="relative">
                        <Search aria-hidden="true" className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input id={`requests-search-${controlId}`} type="search" placeholder={arUI ? 'اسم العميل، الخدمة، الجوال أو المدينة' : 'Client, service, phone or city'} value={searchQuery}
                            onChange={event => { setSearchQuery(event.target.value); setCurrentPage(1); }}
                            className="w-full rounded-xl border border-border bg-card py-3 ps-11 pe-4 text-sm text-foreground" />
                    </div>
                </div>
                <div>
                    <label htmlFor={`requests-status-${controlId}`}>{arUI ? 'الحالة' : 'Status'}</label>
                    <select id={`requests-status-${controlId}`} value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setCurrentPage(1); }}>
                        <option value="all">{arUI ? 'كل الحالات' : 'All statuses'}</option>
                        {statuses.map(status => <option key={status} value={status}>{t(`legal.status.${status}`) === `legal.status.${status}` ? status : t(`legal.status.${status}`)}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor={`requests-sort-${controlId}`}>{arUI ? 'الترتيب' : 'Sort by'}</label>
                    <select id={`requests-sort-${controlId}`} value={sortOrder} onChange={event => { setSortOrder(event.target.value); setCurrentPage(1); }}>
                        <option value="newest">{arUI ? 'الأحدث أولًا' : 'Newest first'}</option>
                        <option value="oldest">{arUI ? 'الأقدم أولًا' : 'Oldest first'}</option>
                        <option value="name">{arUI ? 'اسم العميل' : 'Client name'}</option>
                    </select>
                </div>
                <button type="button" onClick={fetchRequests} disabled={isLoading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground disabled:opacity-50">
                    <RotateCw aria-hidden="true" className={`h-4 w-4 ${isLoading ? 'animate-spin motion-reduce:animate-none' : ''}`} />{arUI ? 'تحديث' : 'Refresh'}
                </button>
            </div>
            {loadError && <div role="alert" className="mx-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{arUI ? 'تعذر تحميل الطلبات. أعد المحاولة باستخدام زر التحديث.' : 'Could not load requests. Use Refresh to try again.'}</div>}
            {serverTotal > requests.length && <p className="px-4 text-sm text-muted-foreground">{arUI ? `يعرض أحدث ${requests.length} من ${serverTotal} طلب. البحث والفلترة ضمن الطلبات المعروضة.` : `Showing the latest ${requests.length} of ${serverTotal} requests. Search and filters apply to these records.`}</p>}
            {!isLoading && (!loadError || requests.length > 0) && <p role="status" aria-live="polite" className="px-4 text-sm text-muted-foreground">{arUI ? `${filteredRequests.length} طلب مطابق` : `${filteredRequests.length} matching requests`}</p>}

            {/* Requests List */}
            <div className="calm-panel bg-card rounded-[1rem] border border shadow-sm dark:shadow-xl shadow-primary/5 dark:shadow-stone-400 overflow-hidden min-h-[400px]">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-32 gap-4">
                        <div className="w-12 h-12 rounded-full border-4 border border-t-border dark:border-t-slate-900 animate-spin" />
                        <p className="text-xs font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{t('common.loading')}</p>
                    </div>
                ) : filteredRequests.length > 0 ? (
                    <>
                        {/* Mobile cards */}
                        <div data-request-layout="cards" className="md:hidden divide-y divide-slate-100">
                            {visibleRequests.map((req) => {
                                const badge = getStatusBadge(req);
                                return (
                                    <motion.button
                                        key={req.id}
                                        initial={false}
                                        animate={{ opacity: 1 }}
                                        onClick={() => openDetails(req)}
                                        className="w-full text-start p-4 active:bg-muted/70 transition-colors"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="calm-icon w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-slate-900 shrink-0">
                                                    <User className="w-5 h-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-black text-slate-900 truncate">{req.clientName}</p>
                                                    <p dir="ltr" className="text-[11px] font-bold text-muted-foreground dark:text-slate-400 text-start">{req.phone}</p>
                                                </div>
                                            </div>
                                            <span className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider shrink-0 ${badge.variantClass}`}>
                                                {badge.label}
                                            </span>
                                        </div>
                                        <div className="mt-3 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-xs font-black text-slate-700 truncate">{req.serviceType}</p>
                                                <p className="text-[11px] font-bold text-muted-foreground dark:text-slate-400 truncate">{req.city} - {req.district}</p>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-muted-foreground dark:text-slate-400 shrink-0">
                                                <Calendar className="w-3.5 h-3.5" />
                                                <span className="text-[10px] font-bold">
                                                    {displayDate(req.createdAt, 'dd MMM yyyy')}
                                                </span>
                                            </div>
                                        </div>
                                    </motion.button>
                                );
                            })}
                        </div>

                        {/* Desktop table */}
                        <div data-request-layout="table" className="hidden md:block overflow-x-auto">
                            <table className={`w-full ${language === 'ar' ? 'text-right' : 'text-left'} border-collapse`}>
                            <thead>
                                <tr className="bg-muted/50 border-b border">
                                    <th className="px-3 py-3 sm:px-6 sm:py-5 text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{t('admin.legal.headers.parties')}</th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-5 text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{t('admin.legal.headers.type')}</th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-5 text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{t('admin.legal.headers.status')}</th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-5 text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{t('marketing.table.date')}</th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-5 text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest text-center">{t('admin.legal.headers.actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {visibleRequests.map((req) => (
                                    <motion.tr 
                                        key={req.id}
                                        initial={false}
                                        animate={{ opacity: 1 }}
                                        className="group hover:bg-muted/50 transition-colors"
                                    >
                                        <td className="px-3 py-3 sm:px-6 sm:py-5">
                                            <div className="flex items-center gap-4">
                                                <div className="calm-icon w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-slate-900 group-hover:bg-background group-hover:dark:bg-slate-950 group-hover:text-foreground group-hover:dark:text-white transition-all">
                                                    <User className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black text-slate-900">{req.clientName}</p>
                                                    <p className="text-[11px] font-bold text-muted-foreground dark:text-slate-400">{req.phone}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3 sm:px-6 sm:py-5">
                                            <div>
                                                <p className="text-sm font-black text-slate-900">{req.serviceType}</p>
                                                <p className="text-[11px] font-bold text-muted-foreground dark:text-slate-400">{req.city} - {req.district}</p>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3 sm:px-6 sm:py-5">
                                            {(() => {
                                                let label = t(`legal.status.${req.status}`) || (req.paymentStatus === 'PAID' ? t('admin.trans.paid') : t('admin.trans.unpaid'));
                                                let variantClass = req.paymentStatus === 'PAID' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600';

                                                if (req.category === 'legal' || req.targetDepartment === 'legal' || req.targetDepartment === 'marketing') {
                                                    if (req.clientDecision === 'accepted') {
                                                        label = t('legal.decision.accepted');
                                                        variantClass = 'bg-emerald-100 text-emerald-700';
                                                    } else if (req.clientDecision === 'rejected') {
                                                        label = t('legal.decision.rejected');
                                                        variantClass = 'bg-rose-100 text-rose-700';
                                                    } else if (req.invoiceSent) {
                                                        label = t('legal.invoice.sent');
                                                        variantClass = 'bg-blue-100 text-blue-700';
                                                    }
                                                }

                                                return (
                                                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${variantClass}`}>
                                                        {label}
                                                    </span>
                                                );
                                            })()}
                                        </td>
                                        <td className="px-3 py-3 sm:px-6 sm:py-5">
                                            <div className="flex items-center gap-2 text-muted-foreground dark:text-slate-400">
                                                <Calendar className="w-3.5 h-3.5" />
                                                <span className="text-[11px] font-bold">
                                                    {displayDate(req.createdAt, 'dd MMMM yyyy')}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3 sm:px-6 sm:py-5 text-center">
                                            <button 
                                                onClick={() => openDetails(req)}
                                                aria-label={arUI ? `تفاصيل طلب ${req.clientName}` : `View request for ${req.clientName}`}
                                                className="p-2 rounded-xl border border hover:border-border hover:dark:border-slate-900 hover:bg-card hover:dark:bg-slate-900 hover:text-foreground hover:dark:text-white transition-all text-muted-foreground dark:text-slate-400"
                                            >
                                                <ExternalLink className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </motion.tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    </>
                ) : (
                    internal ? <EmptyState
                        title={loadError ? (arUI ? 'الطلبات غير متاحة الآن' : 'Requests are unavailable') : searchQuery || statusFilter !== 'all' ? (arUI ? 'لا توجد طلبات مطابقة' : 'No matching requests') : t('common.noData')}
                        description={arUI ? 'استخدم البحث والفلترة للوصول إلى الطلب المطلوب، أو حدّث القائمة.' : 'Search and filter to find a request, or refresh the list.'}
                    >
                        {(searchQuery || statusFilter !== 'all') && <Button variant="outline" onClick={resetFilters}>{arUI ? 'مسح البحث والفلترة' : 'Clear search and filters'}</Button>}
                        <Button variant="outline" onClick={fetchRequests}>{arUI ? 'تحديث' : 'Refresh'}</Button>
                    </EmptyState> : <div className="flex flex-col items-center justify-center py-16 gap-3 md:gap-6">
                        <div className="p-4 sm:p-8 rounded-[1rem] bg-muted">
                            <Briefcase className="w-16 h-16 text-foreground dark:text-slate-200" />
                        </div>
                        <p className="text-sm font-semibold text-muted-foreground">{loadError ? (arUI ? 'الطلبات غير متاحة الآن' : 'Requests are unavailable') : searchQuery || statusFilter !== 'all' ? (arUI ? 'لا توجد طلبات مطابقة' : 'No matching requests') : t('common.noData')}</p>
                        {(searchQuery || statusFilter !== 'all') && <button type="button" onClick={resetFilters} className="rounded-xl border border-border bg-card px-4 py-2 text-sm text-foreground">{arUI ? 'مسح البحث والفلترة' : 'Clear search and filters'}</button>}
                    </div>
                )}
             </div>
             {!isLoading && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage} totalItems={filteredRequests.length} itemsLabel={arUI ? 'طلب' : 'requests'} />}

            {/* Details Dialog */}
            <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
                <DialogContent className="calm-overlay w-[95vw] sm:max-w-2xl bg-card rounded-[1rem] border-none shadow-sm dark:shadow-2xl p-0 overflow-hidden" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                    <DialogHeader className="p-4 sm:p-8 bg-background dark:bg-slate-950 text-foreground dark:text-white flex flex-row items-center justify-between">
                        <div>
                            <DialogTitle className="text-xl sm:text-2xl font-black">{selectedRequest?.serviceType}</DialogTitle>
                            <p className="text-muted-foreground dark:text-slate-400 text-xs font-bold mt-1 uppercase tracking-widest">
                                {t(`admin.service_requests.category.${selectedRequest?.category}`) || selectedRequest?.category}
                            </p>

                        </div>
                    </DialogHeader>

                    {selectedRequest && (
                        <div className="p-4 sm:p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <ProviderRequestPanel requestId={selectedRequest.id} admin />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
                                <div className="space-y-6">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">العميل</label>
                                        <div className="flex items-center gap-3">
                                            <div className="calm-icon w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-slate-900">
                                                <User className="w-4 h-4" />
                                            </div>
                                            <span className="font-bold text-slate-900">{selectedRequest.clientName}</span>
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">الهاتف</label>
                                        <div className="flex items-center gap-3">
                                            <div className="calm-icon w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-slate-900">
                                                <Phone className="w-4 h-4" />
                                            </div>
                                            <span className="font-bold text-slate-900">{selectedRequest.phone}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">الموقع</label>
                                        <div className="flex items-center gap-3">
                                            <div className="calm-icon w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-slate-900">
                                                <MapPin className="w-4 h-4" />
                                            </div>
                                            <span className="font-bold text-slate-900">{selectedRequest.city}, {selectedRequest.district}</span>
                                        </div>
                                    </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">المبلغ والدفع</label>
                                        
                                        {((department === 'marketing' || department === 'legal') && !selectedRequest.invoiceSent) ? (
                                            <div className="space-y-3 pt-2">
                                                <div className="flex flex-col gap-2">
                                                    <div className="relative">
                                                        <input 
                                                            type="number" 
                                                            min="0"
                                                            placeholder="0.00"
                                                            value={invoicePrice}
                                                            onChange={(e) => { 
                                                                setInvoiceMessage(null); 
                                                                setInvoicePrice(e.target.value); 
                                                            }}
                                                            className="w-full bg-muted border border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-900"
                                                        />
                                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-slate-400"><SaudiRiyalSymbol iconClassName="h-3.5 w-3.5" /></span>
                                                    </div>
                                                    
                                                    <button 
                                                        onClick={handleSendInvoice} 
                                                        disabled={isSendingInvoice || !invoicePrice} 
                                                        className="calm-primary w-full bg-card dark:bg-slate-900 text-foreground dark:text-white py-3 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all flex justify-center items-center gap-2 shadow-lg disabled:opacity-50"
                                                    >
                                                        {isSendingInvoice ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <>
                                                                <CheckCircle className="w-4 h-4" />
                                                                <span>{department === 'marketing' || department === 'legal' ? 'إرسال السعر للعميل' : 'إرسال الفاتورة للعميل'}</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </div>

                                                {invoiceMessage && (
                                                    <div className={`p-3 text-xs font-bold rounded-xl flex items-center gap-2 ${
                                                        invoiceMessage?.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                                                    }`}>
                                                        {invoiceMessage?.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                                                        {invoiceMessage.text}
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                                     selectedRequest.paymentStatus === 'PAID' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                                                }`}>
                                                    <CheckCircle className="w-4 h-4" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900">
                                                        <SaudiRiyalAmount amount={selectedRequest.price || selectedRequest.invoicePrice || 0} locale="ar-SA" />
                                                    </span>
                                                    <span className="text-[10px] font-bold text-muted-foreground dark:text-slate-400 uppercase tracking-widest">
                                                        {selectedRequest.paymentStatus === 'PAID' ? 'تم الدفع' : selectedRequest.invoiceSent ? 'بانتظار الدفع' : 'قيد المراجعة'}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 pt-6 border-t border">
                                <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">{language === 'ar' ? 'تعيين مزود الخدمة' : 'Assign Provider'}</label>
                                        <select
                                            value={targetDepartmentValue}
                                            onChange={(e) => setTargetDepartmentValue(e.target.value)}
                                            className="w-full bg-muted border border rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-border focus:dark:border-slate-900"
                                        >
                                            <option value="">{language === 'ar' ? 'غير محدد' : 'Unassigned'}</option>
                                            <option value="legal">{language === 'ar' ? 'الخدمات القانونية' : 'Legal Services'}</option>
                                            <option value="marketing">{language === 'ar' ? 'خدمات التسويق' : 'Marketing Services'}</option>
                                            <option value="real_estate">{language === 'ar' ? 'إدارة الأملاك' : 'Properties Management'}</option>
                                            <option value="finance">{language === 'ar' ? 'الإدارة المالية' : 'Financial Management'}</option>
                                            <option value="employees">{language === 'ar' ? 'إدارة الموظفين' : 'Employees Management'}</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">حالة الطلب</label>
                                        <select
                                            value={statusValue}
                                            onChange={(e) => setStatusValue(e.target.value)}
                                            className="w-full bg-muted border border rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-border focus:dark:border-slate-900"
                                        >
                                            <option value="pending">قيد الانتظار</option>
                                            <option value="assigned">تم التعيين</option>
                                            <option value="in_progress">قيد المعالجة</option>
                                            <option value="completed">مكتمل</option>
                                            <option value="cancelled">ملغي</option>
                                        </select>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleUpdateStatus}
                                        disabled={isUpdatingStatus}
                                        className="self-end bg-background dark:bg-slate-950 text-foreground dark:text-white py-3 px-5 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-muted hover:dark:bg-slate-800 transition-all flex justify-center items-center gap-2 disabled:opacity-50"
                                    >
                                        {isUpdatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                        حفظ الحالة
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={handleOpenChat}
                                        className="bg-muted text-slate-700 py-3 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-muted transition-all flex items-center gap-2"
                                    >
                                        <MessageSquare className="w-4 h-4" />
                                        فتح الشات
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        disabled={isDeleting}
                                        className="bg-red-50 text-red-600 py-3 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-red-100 transition-all flex items-center gap-2 disabled:opacity-50"
                                    >
                                        {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                        حذف الطلب
                                    </button>
                                </div>
                            </div>

                            {selectedRequest.description && (
                                <div className="space-y-2 pt-6 border-t border">
                                    <label className="text-[10px] font-black text-muted-foreground dark:text-slate-400 uppercase tracking-widest">التفاصيل</label>
                                    <p className="text-sm font-medium text-slate-600 leading-relaxed bg-muted p-4 rounded-2xl">{selectedRequest.description}</p>
                                </div>
                            )}

                             <div className="pt-6 border-t border flex items-center justify-between">
                                <div className="flex items-center gap-2 text-muted-foreground dark:text-slate-400 text-[10px] font-bold">
                                    <Calendar className="w-3.5 h-3.5" />
                                    <span>تاريخ الطلب: {displayDate(selectedRequest.createdAt, 'dd MMMM yyyy')}</span>
                                </div>
                                <div className="font-black text-slate-900 text-lg">
                                    <SaudiRiyalAmount amount={selectedRequest.price} locale="ar-SA" iconClassName="h-3 w-3 text-muted-foreground dark:text-slate-400" />
                                </div>
                             </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
