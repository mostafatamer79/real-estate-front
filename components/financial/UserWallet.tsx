"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { financialApi, type FinancialTransaction } from '@/lib/financial-service';
import { SaudiRiyalAmount } from '@/components/ui/saudi-riyal';
import { useLanguage } from '@/context/LanguageContext';

export default function UserWallet() {
  const { language } = useLanguage();
  const ar = language === 'ar';
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    financialApi.getMyWallet().then(data => {
      if (active) setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return <Card className="min-w-0 bg-card text-foreground" dir={ar ? 'rtl' : 'ltr'}>
    <CardHeader className="gap-3">
      <CardTitle>{ar ? 'المدفوعات والفواتير' : 'Payments and invoices'}</CardTitle>
      <p className="text-sm leading-7 text-muted-foreground">{ar ? 'راجع فواتيرك وسدّد الفاتورة أو الاشتراك مباشرة عبر بوابة الدفع.' : 'Review invoices and pay an invoice or subscription directly through checkout.'}</p>
      <Button asChild className="min-h-11 w-fit bg-[#246ba3] text-white hover:bg-[#102b46]"><Link href="/wallet">{ar ? 'عرض الفواتير وسدادها' : 'View and pay invoices'}</Link></Button>
    </CardHeader>
    <CardContent>
      <h3 className="mb-4 font-semibold">{ar ? 'سجل العمليات السابقة' : 'Transaction history'}</h3>
      {loading ? <p role="status" className="flex items-center gap-2 py-6"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{ar ? 'جارٍ تحميل العمليات…' : 'Loading transactions…'}</p> : error ? <div role="alert" className="space-y-3">
        <p>{ar ? 'تعذر تحميل سجل العمليات.' : 'Could not load transaction history.'}</p>
        <Button type="button" variant="outline" onClick={() => { setLoading(true); setError(false); setAttempt(value => value + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</Button>
      </div> : <div className="overflow-x-auto"><Table>
        <TableHeader><TableRow>
          {[ar ? 'رقم العملية' : 'Reference', ar ? 'النوع' : 'Type', ar ? 'التاريخ' : 'Date', ar ? 'المبلغ' : 'Amount', ar ? 'الحالة' : 'Status'].map(label => <TableHead key={label} className="text-start">{label}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{transactions.length ? transactions.slice(0, 10).map(transaction => <TableRow key={transaction.id}>
          <TableCell>{transaction.id.slice(0, 8)}</TableCell>
          <TableCell>{transaction.type}</TableCell>
          <TableCell className="whitespace-nowrap">{new Date(transaction.transactionDate).toLocaleDateString(ar ? 'ar-SA' : 'en-US')}</TableCell>
          <TableCell><SaudiRiyalAmount amount={transaction.amount} locale={ar ? 'ar-SA' : 'en-US'} iconClassName="h-4 w-4" /></TableCell>
          <TableCell>{transaction.status}</TableCell>
        </TableRow>) : <TableRow><TableCell colSpan={5} className="py-6 text-center text-muted-foreground">{ar ? 'لا توجد عمليات مسجلة' : 'No transactions yet'}</TableCell></TableRow>}</TableBody>
      </Table></div>}
    </CardContent>
  </Card>;
}
