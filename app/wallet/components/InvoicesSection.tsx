"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useLanguage } from '@/context/LanguageContext';
import {
  Loader2,
  AlertCircle,
  RefreshCw,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Invoice } from './types';
import InvoiceModal from '@/app/src/components/invoice';
import { apiClient } from '@/lib/client';
import { financialApi } from '@/lib/api';
import { serviceRequestApi } from '@/lib/service-request-api';
import toast from 'react-hot-toast';
import PaymentMethodsModal from '@/components/Payment/PaymentMethodsModal';
import { SaudiRiyalAmount } from '@/components/ui/saudi-riyal';
import { canPayInvoice, mapWalletInvoice } from '@/lib/wallet-invoice-data';
import styles from '../wallet-redesign.module.css';

export interface WalletInvoiceItem extends Partial<Invoice> {
  id: string;
  invoice?: string;
  amount?: string;
  date?: string;
  service?: string;
  status?: string;
  originalStatus?: string;
  isSubscription?: boolean;
  isSubscriptionActive?: boolean;
  subscriptionId?: string;
  isPendingDecision?: boolean;
  isUnderReview?: boolean;
  originalDecision?: string;
  raw?: Record<string, unknown>;
}

interface InvoicesSectionProps {
  invoices: WalletInvoiceItem[];
  onRefresh?: () => void;
  balance?: number | null;
  balanceStatus?: 'idle' | 'loading' | 'available' | 'stale' | 'error';
  fetchError?: string | null;
  isLoading?: boolean;
  invoicesStatus?: 'idle' | 'loading' | 'success' | 'stale' | 'error';
  subscriptionsStatus?: 'idle' | 'loading' | 'success' | 'stale' | 'error';
}

const InvoicesSection: React.FC<InvoicesSectionProps> = ({
  invoices,
  onRefresh,
  fetchError = null,
  isLoading = false,
  invoicesStatus = 'idle',
  subscriptionsStatus = 'idle',
}) => {
  const { t, language } = useLanguage();
  const isRtl = language === 'ar';

  // Modal and action states
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<(ReturnType<typeof mapWalletInvoice> & { paymentStatus: "paid" | "unpaid" }) | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<WalletInvoiceItem | null>(null);

  // Synchronous pending guards & unmounted refs
  const isMountedRef = useRef(true);
  const decisionPendingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);


  const handleDecision = async (
    id: string,
    decision: 'accepted' | 'rejected',
    invoiceItem?: WalletInvoiceItem
  ) => {
    if (decisionPendingRef.current) return;
    decisionPendingRef.current = true;
    setProcessingId(id);

    try {
      await apiClient.put(`/service-requests/${id}/client-decision`, { decision });
      if (!isMountedRef.current) return;
      toast.success(
        decision === 'accepted'
          ? t('legal.decision.successAccept') || 'تم قبول الطلب بنجاح'
          : t('legal.decision.successReject') || 'تم رفض الطلب'
      );

      if (decision === 'accepted' && invoiceItem && canPayInvoice(invoiceItem)) {
        setPaymentInvoice(invoiceItem);
        setIsPaymentModalOpen(true);
      }
      if (onRefresh) onRefresh();
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const errorObj = err as { response?: { data?: { message?: string } } };
      toast.error(errorObj?.response?.data?.message || t('legal.decision.error') || 'فشل تنفيذ القرار');
    } finally {
      decisionPendingRef.current = false;
      if (isMountedRef.current) {
        setProcessingId(null);
      }
    }
  };

  const handleViewInvoice = (invoiceItem: WalletInvoiceItem) => {
    const mapped = mapWalletInvoice(invoiceItem as Parameters<typeof mapWalletInvoice>[0]);
    setSelectedInvoice({ ...mapped, paymentStatus: mapped.paymentStatus === "paid" ? "paid" : "unpaid" });
    setShowInvoiceModal(true);
  };

  // Sync selectedInvoice when invoices prop updates
  useEffect(() => {
    if (selectedInvoice && invoices) {
      const updated = invoices.find((inv) => inv.id === selectedInvoice.id);
      if (updated) {
        const mapped = mapWalletInvoice(updated as Parameters<typeof mapWalletInvoice>[0]);
        setSelectedInvoice({ ...mapped, paymentStatus: mapped.paymentStatus === "paid" ? "paid" : "unpaid" });
      }
    }
  }, [invoices, selectedInvoice?.id]);

  const handleDeleteInvoice = async (
    id: string,
    isSubscription?: boolean,
    invoiceItem?: WalletInvoiceItem
  ) => {
    if (!confirm(t('common.confirmDelete') || 'هل أنت متأكد من الحذف؟')) return;

    setProcessingId(id);
    try {
      if (isSubscription) {
        await apiClient.delete(`/subscriptions/${id}`);
      } else if (
        invoiceItem?.isPendingDecision ||
        invoiceItem?.isUnderReview ||
        invoiceItem?.invoice?.startsWith('REQ-')
      ) {
        await serviceRequestApi.remove(id);
      } else {
        await financialApi.deleteInvoice(id);
      }
      if (!isMountedRef.current) return;
      toast.success(t('common.deleteSuccess') || 'تم الحذف بنجاح');
      if (onRefresh) onRefresh();
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const errorObj = err as { response?: { data?: { message?: string } } };
      toast.error(errorObj?.response?.data?.message || t('common.deleteError') || 'فشل الحذف');
    } finally {
      if (isMountedRef.current) {
        setProcessingId(null);
      }
    }
  };

  const StatusBadge = ({ invoiceItem }: { invoiceItem: WalletInvoiceItem }) => {
    const isPaid =
      invoiceItem.isSubscriptionActive ||
      invoiceItem.status === t('wallet.paid') ||
      invoiceItem.status === 'مدفوع' ||
      invoiceItem.status === 'تم الدفع';

    const isPending =
      invoiceItem.isPendingDecision && !isPaid;

    let badgeClass = 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-300/40';
    if (isPaid) {
      badgeClass = 'bg-slate-500/10 text-slate-800 dark:text-slate-300 border-slate-400/40';
    } else if (invoiceItem.isUnderReview) {
      badgeClass = 'bg-slate-200/60 text-slate-700 dark:bg-white/10 dark:text-slate-300 border-slate-300/40';
    } else if (isPending) {
      badgeClass = 'bg-slate-500/15 text-slate-800 dark:text-slate-300 border-slate-400/40';
    }

    return (
      <span
        className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${badgeClass}`}
      >
        {invoiceItem.status}
      </span>
    );
  };

  const ActionButtons = ({ invoiceItem }: { invoiceItem: WalletInvoiceItem }) => {
    const isPaid =
      invoiceItem.isSubscriptionActive ||
      invoiceItem.status === t('wallet.paid') ||
      invoiceItem.status === 'مدفوع' ||
      invoiceItem.status === 'تم الدفع';

    return (
      <div className="flex items-center justify-end gap-1.5 flex-wrap sm:flex-nowrap">
        <Button
          size="sm"
          variant="ghost"
          className="h-9 px-3 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-bold"
          onClick={() => handleViewInvoice(invoiceItem)}
          aria-label={`${t('common.view') || 'عرض'} ${invoiceItem.invoice || ''}`}
        >
          <Eye className="w-3.5 h-3.5 ml-1" />
          {t('common.view') || 'عرض'}
        </Button>

        <Button
          size="sm"
          variant="ghost"
          className="h-9 px-3 text-rose-600 hover:text-rose-800 hover:bg-rose-500/10 font-bold"
          onClick={(e) => {
            e.stopPropagation();
            handleDeleteInvoice(invoiceItem.id, invoiceItem.isSubscription, invoiceItem);
          }}
          disabled={processingId === invoiceItem.id}
          aria-label={`${t('common.delete') || 'حذف'} ${invoiceItem.invoice || ''}`}
        >
          {processingId === invoiceItem.id ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Trash2 className="w-3.5 h-3.5 ml-1" />
              {t('common.delete') || 'حذف'}
            </>
          )}
        </Button>

        {invoiceItem.isSubscriptionActive ? (
          <span className="text-[11px] font-black text-slate-800 dark:text-slate-300 px-3 py-1.5 bg-slate-500/15 rounded-lg border border-slate-400/30">
            {isRtl ? 'نشط' : 'Active'}
          </span>
        ) : invoiceItem.isUnderReview ? (
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-400 px-3 py-1.5 bg-slate-100 dark:bg-white/10 rounded-lg border border-slate-200 dark:border-white/10">
            {isRtl ? 'بانتظار التسعير' : 'Under Review'}
          </span>
        ) : invoiceItem.isPendingDecision && !isPaid ? (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              className="h-9 px-3 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-lg"
              onClick={(e) => {
                e.stopPropagation();
                handleDecision(invoiceItem.id, 'accepted', invoiceItem);
              }}
              disabled={processingId === invoiceItem.id}
            >
              <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
              {t('legal.decision.accept') || 'قبول'}
            </Button>
            {invoiceItem.originalDecision !== 'rejected' && (
              <Button
                size="sm"
                variant="outline"
                className="h-9 px-3 border-rose-300 text-rose-700 hover:bg-rose-100 dark:text-rose-300 font-bold rounded-lg"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDecision(invoiceItem.id, 'rejected');
                }}
                disabled={processingId === invoiceItem.id}
              >
                <XCircle className="w-3.5 h-3.5 ml-1" />
                {t('legal.decision.reject') || 'رفض'}
              </Button>
            )}
          </div>
        ) : (
          !isPaid && canPayInvoice(invoiceItem) && (
            <Button
              size="sm"
              className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-400 dark:hover:bg-slate-300 dark:text-slate-950 text-white font-black rounded-lg"
              onClick={(e) => {
                e.stopPropagation();
                setPaymentInvoice(invoiceItem);
                setIsPaymentModalOpen(true);
              }}
            >
              {invoiceItem.isSubscription ? (isRtl ? 'دفع الاشتراك' : 'Pay Subscription') : (t('wallet.pay') || 'دفع')}
            </Button>
          )
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full min-w-0">
      {/* Explicit Fetch Failure / Retry Banner */}
      {fetchError && (
        <div role="alert" className={styles.retryBanner}>
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
            <p className="text-sm font-bold">{fetchError}</p>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-slate-600 dark:bg-slate-400 text-white dark:text-slate-950 font-black text-xs hover:bg-slate-700 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {isRtl ? 'إعادة المحاولة' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {/* Open Financial Ledger Section */}
      <section aria-labelledby="invoices-ledger-heading" className={styles.ledgerContainer}>
        <div className="p-4 sm:p-7">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 id="invoices-ledger-heading" className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {t('wallet.invoices.title') || 'سجل الفواتير والمطالبات المالية'}
              </h2>
              <p className="text-slate-600 dark:text-slate-400 font-bold text-xs sm:text-sm mt-0.5">
                {t('wallet.invoices.manageDesc') || 'متابعة الفواتير المعتمدة وعمليات السداد للمحفظة'}
              </p>
            </div>
          </div>

          {/* Partial ledger refresh stale indicator */}
          {(invoicesStatus === 'stale' || subscriptionsStatus === 'stale') && (
            <div role="alert" className="p-3 mb-4 rounded-xl bg-slate-500/10 border border-slate-500/25 text-xs font-bold text-slate-900 dark:text-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-400" />
                <span>
                  {invoicesStatus === 'stale' && subscriptionsStatus === 'stale'
                    ? (isRtl ? 'تعذر تحديث سجل الفواتير والاشتراكات؛ يتم عرض البيانات المحفوظة.' : 'Could not refresh invoices and subscriptions; showing cached records.')
                    : invoicesStatus === 'stale'
                      ? (isRtl ? 'تعذر تحديث الفواتير؛ يتم عرض الفواتير السابقة مع الاشتراكات المحدثة.' : 'Could not refresh invoices; showing cached invoices alongside updated subscriptions.')
                      : (isRtl ? 'تعذر تحديث الاشتراكات؛ يتم عرض الاشتراكات السابقة مع الفواتير المحدثة.' : 'Could not refresh subscriptions; showing cached subscriptions alongside updated invoices.')}
                </span>
              </div>
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-600/15 dark:bg-slate-400/20 text-slate-900 dark:text-slate-200 hover:bg-slate-600/25 text-[11px] font-black transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isRtl ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              )}
            </div>
          )}

          {/* Desktop Ledger Table (>= md) */}
          <div className="hidden md:block rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="overflow-x-auto w-full">
              <Table className={styles.ledgerTable}>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.table.invoiceNo') || 'رقم الفاتورة'}
                    </TableHead>
                    <TableHead className="text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.table.service') || 'الخدمة'}
                    </TableHead>
                    <TableHead className="text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.table.date') || 'التاريخ'}
                    </TableHead>
                    <TableHead className="text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.table.amount') || 'المبلغ'}
                    </TableHead>
                    <TableHead className="text-center font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.table.status') || 'الحالة'}
                    </TableHead>
                    <TableHead className="text-left font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {t('wallet.commission.actions') || 'الإجراءات'}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoiceItem, index) => (
                    <TableRow key={invoiceItem.id || index} className={styles.ledgerRow}>
                      <TableCell className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {invoiceItem.invoice || invoiceItem.id.substring(0, 8).toUpperCase()}
                      </TableCell>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap max-w-[220px] truncate">
                        {invoiceItem.service}
                      </TableCell>
                      <TableCell className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {invoiceItem.date}
                      </TableCell>
                      <TableCell className="font-black text-slate-900 dark:text-white whitespace-nowrap">
                        <SaudiRiyalAmount
                          amount={Number(String(invoiceItem.amount).replace(/,/g, '')) || 0}
                          locale={isRtl ? 'ar-SA' : 'en-US'}
                        />
                      </TableCell>
                      <TableCell className="text-center whitespace-nowrap">
                        <StatusBadge invoiceItem={invoiceItem} />
                      </TableCell>
                      <TableCell className="text-left whitespace-nowrap">
                        <ActionButtons invoiceItem={invoiceItem} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Mobile Ledger Cards (< md) */}
          <div className="md:hidden space-y-3">
            {invoices.map((invoiceItem, index) => (
              <article key={invoiceItem.id || index} className={styles.mobileLedgerCard}>
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-0.5">
                      {t('wallet.table.invoiceNo') || 'رقم الفاتورة'}
                    </p>
                    <p className="font-extrabold text-slate-900 dark:text-white truncate">
                      {invoiceItem.invoice || invoiceItem.id.substring(0, 8).toUpperCase()}
                    </p>
                  </div>
                  <StatusBadge invoiceItem={invoiceItem} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-3 pt-2 border-t border-slate-100 dark:border-white/5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {t('wallet.table.service') || 'الخدمة'}
                    </p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {invoiceItem.service}
                    </p>
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {t('wallet.table.amount') || 'المبلغ'}
                    </p>
                    <p className="text-xs font-black text-slate-900 dark:text-white">
                      <SaudiRiyalAmount
                        amount={Number(String(invoiceItem.amount).replace(/,/g, '')) || 0}
                        locale={isRtl ? 'ar-SA' : 'en-US'}
                      />
                    </p>
                  </div>
                  <div className="min-w-0 col-span-2">
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {t('wallet.table.date') || 'التاريخ'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {invoiceItem.date}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                  <ActionButtons invoiceItem={invoiceItem} />
                </div>
              </article>
            ))}

            {/* Empty State */}
            {!isLoading && invoices.length === 0 && !fetchError && (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/10 p-8 text-center">
                <p className="text-sm font-black text-slate-600 dark:text-slate-400 mb-1">
                  {t('common.noData') || 'لا توجد فواتير أو حركات مالية مسجلة'}
                </p>
                <p className="text-xs text-slate-500">
                  {isRtl ? 'ستظهر هنا الفواتير المعتمدة والمطالبات المالية عند إصدارها.' : 'Approved invoices and claims will appear here once issued.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Invoice Detail Modal */}
      <InvoiceModal
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        serviceRequest={selectedInvoice}
        onDecision={handleDecision}
        onPay={selectedInvoice && canPayInvoice(selectedInvoice) ? () => {
          setPaymentInvoice(selectedInvoice);
          setIsPaymentModalOpen(true);
        } : undefined}
        isPendingDecision={selectedInvoice?.isPendingDecision as boolean | undefined}
      />

      {/* Payment Methods Modal for invoice checkout */}
      <PaymentMethodsModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        invoiceId={paymentInvoice?.isSubscription ? undefined : paymentInvoice?.id}
        subscriptionId={paymentInvoice?.isSubscription ? paymentInvoice?.subscriptionId : undefined}
        allowWallet={
          !['GeideaWalletTopup', 'GeideaSubscription'].includes(
            (paymentInvoice?.raw as { referenceType?: string } | undefined)?.referenceType || ''
          ) && !paymentInvoice?.isSubscription
        }
        price={parseFloat(String(paymentInvoice?.amount || '0').replace(/,/g, ''))}
        onPaymentSuccess={async () => {
          if (onRefresh) onRefresh();
          toast.success(t('payment.success') || 'تم الدفع بنجاح');
        }}
      />
    </div>
  );
};

export default InvoicesSection;
