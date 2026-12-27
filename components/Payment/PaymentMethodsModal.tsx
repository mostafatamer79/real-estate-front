"use client";
import { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CreditCard, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { geideaEnabled, useGeideaCheckout } from '@/hooks/useGeideaCheckout';

interface PaymentMethodsModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId?: string;
  invoiceId?: string;
  subscriptionId?: string;
  price: number;
  onPaymentSuccess: () => void;
  allowWallet?: boolean;
}

export default function PaymentMethodsModal({ isOpen, onClose, bookingId, invoiceId, subscriptionId, price, onPaymentSuccess }: PaymentMethodsModalProps) {
  const { t, language } = useLanguage();
  const ar = language === 'ar';
  const geidea = useGeideaCheckout(language);
  const available = geideaEnabled && Boolean(bookingId || invoiceId || subscriptionId);
  const [processing, setProcessing] = useState(false);
  if (!Number.isFinite(price) || price <= 0) return null;
  const handlePayment = async () => {
    if (!available || processing) return;
    setProcessing(true);
    try {
      if (await geidea.pay({ bookingId, invoiceId, subscriptionId })) {
        toast.success(t('payment.success'));
        onPaymentSuccess();
        onClose();
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t('payment.error'));
    } finally { setProcessing(false); }
  };
  return <Dialog modal={!geidea.processing} open={isOpen} onOpenChange={open => { if (!open && !processing) onClose(); }}>
    <DialogContent className="w-[95vw] max-w-md rounded-2xl bg-background p-6 text-foreground" dir={ar ? 'rtl' : 'ltr'}>
      <DialogHeader className="pr-10">
        <DialogTitle>{ar ? 'الدفع المباشر' : 'Direct payment'}</DialogTitle>
        <DialogDescription>{t('payment.amountRequired')}: {price.toLocaleString(ar ? 'ar-SA' : 'en-US')} {ar ? 'ر.س' : 'SAR'}</DialogDescription>
      </DialogHeader>
      <div className="my-4 flex items-center gap-3 rounded-xl border border-[#b4cce0] p-4"><CreditCard aria-hidden="true" className="h-6 w-6 text-[#246ba3]" /><span>{ar ? 'بطاقة مدى / فيزا / ماستركارد' : 'Mada / Visa / Mastercard'}</span></div>
      <p className="text-sm leading-7">{ar ? 'يتم الدفع مباشرة للفاتورة أو الاشتراك، دون شحن رصيد في المنصة.' : 'Pay the invoice or subscription directly, without adding a platform balance.'}</p>
      {geidea.error && <p role="alert" className="text-sm text-destructive">{geidea.error}</p>}
      {!available && <p role="status" className="text-sm text-destructive">{ar ? 'الدفع الإلكتروني غير متاح حالياً.' : 'Card payments are currently unavailable.'}</p>}
      <DialogFooter><Button className="mt-4 min-h-12 w-full bg-[#246ba3] text-white hover:bg-[#102b46]" onClick={handlePayment} disabled={!available || processing}>{processing ? <Loader2 aria-label={ar ? 'جارٍ الدفع' : 'Processing'} className="h-5 w-5 animate-spin" /> : geidea.pending ? (ar ? 'التحقق من حالة الدفع' : 'Check payment status') : (ar ? 'الدفع الآن' : 'Pay now')}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
