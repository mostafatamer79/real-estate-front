"use client";

import { useEffect, useState, type ReactNode } from "react";
import api from "@/lib/api";
import type { FinancialWorkspaceSummary, FinancialTransaction } from "@/lib/financial-service";
import { useLanguage } from "@/context/LanguageContext";

type Company = { id: string; name: string };
type Overview = {
  summary: FinancialWorkspaceSummary;
  transactions: FinancialTransaction[];
  invoices: { id: string; description?: string; amount: number; status: string; createdAt: string }[];
};

function useFinanceData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get<T>(path, { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setData(response.data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [path, attempt]);
  return { data, failed, reload: () => { setFailed(false); retry(n => n + 1); } };
}

export default function CompanyFinance({ children }: { children: ReactNode }) {
  const ar = useLanguage().language === "ar";
  const [id, select] = useState("");
  const { data, failed, reload } = useFinanceData<Company[]>("/financial/companies");
  return <>
    <div className="mb-5 rounded-xl border bg-card p-4">
      <label className="flex flex-wrap items-center gap-3 font-semibold">
        {ar ? "عرض البيانات المالية" : "Financial view"}
        <select className="max-w-full rounded-lg border bg-background p-2" value={id} onChange={e => select(e.target.value)}>
          <option value="">{ar ? "كل المنصة" : "Entire platform"}</option>
          {data?.map(c => <option key={c.id} value={c.id}>{c.name} · {c.id.slice(0,8)}</option>)}
        </select>
      </label>
      {failed && <button onClick={reload}>{ar ? "إعادة تحميل الشركات" : "Retry loading companies"}</button>}
      {data?.length === 0 && <p>{ar ? "لا توجد شركات متاحة" : "No companies available"}</p>}
    </div>
    {id ? <CompanyOverview key={id} id={id} ar={ar} /> : children}
  </>;
}

function CompanyOverview({ id, ar }: { id: string; ar: boolean }) {
  const { data, failed, reload } = useFinanceData<Overview>("/financial/companies/" + id);
  if (failed) return <button onClick={reload}>{ar ? "تعذر تحميل بيانات الشركة، حاول مجددًا" : "Unable to load company. Retry"}</button>;
  if (!data) return <p role="status">{ar ? "جارٍ تحميل بيانات الشركة…" : "Loading company…"}</p>;
  const { summary, transactions, invoices } = data;
  const money = new Intl.NumberFormat(ar ? "ar-SA" : "en", { style: "currency", currency: "SAR" });
  const labels: Record<string,string> = {
    sale: "بيع", rent: "إيجار", commission: "عمولة", expense: "مصروف", deposit: "إيداع",
    withdrawal: "سحب", settlement: "تسوية", tax: "ضريبة", completed: "مكتمل", pending: "قيد الانتظار",
    paid: "مدفوعة", unpaid: "غير مدفوعة", draft: "مسودة", cancelled: "ملغى", failed: "فشل",
  };
  const label = (value: string) => ar ? labels[value] || value : value;
  const totals = [
    [ar ? "المبيعات" : "Sales", summary.totalSales],
    [ar ? "الإيجارات" : "Rentals", summary.totalRentals],
    [ar ? "العمولات" : "Commissions", summary.totalCommission],
    [ar ? "المصروفات" : "Expenses", summary.totalExpenses],
    [ar ? "صافي الربح" : "Net profit", summary.netProfit],
    [ar ? "فواتير مستحقة" : "Outstanding invoices", summary.invoiceStats.outstandingTotal],
  ] as const;
  return <section className="space-y-5">
    <p>{ar ? "بيانات الشركة للقراءة فقط" : "Company finances · Read only"}</p>
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {totals.map(([title, value]) => <div key={title} className="rounded-xl border bg-card p-4">
        <dt>{title}</dt><dd className="text-lg font-bold">{money.format(value)}</dd>
      </div>)}
    </dl>
    {[transactions, invoices].map((rows, i) => <div key={i} className="overflow-x-auto rounded-xl border p-4">
      <h3 className="font-bold">{i ? (ar ? "الفواتير" : "Invoices") : (ar ? "الحركات المالية" : "Transactions")} ({rows.length})</h3>
      {!rows.length ? <p>{ar ? "لا توجد سجلات" : "No records"}</p> :
        <table className="w-full text-start text-sm">
          <thead><tr>{(ar ? ["التاريخ","البيان","الحالة","المبلغ"] : ["Date","Description","Status","Amount"]).map(h => <th className="p-2 text-start" key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id} className="border-t">
            <td className="p-2">{new Date("transactionDate" in row ? row.transactionDate : row.createdAt).toLocaleDateString(ar ? "ar-EG" : "en")}</td>
            <td className="p-2">{"type" in row && label(row.type)} {row.description}</td>
            <td className="p-2">{label(row.status)}</td><td className="whitespace-nowrap p-2">{money.format(row.amount)}</td>
          </tr>)}</tbody>
        </table>}
    </div>)}
  </section>;
}
