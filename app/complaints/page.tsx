import { Suspense } from "react";
import { CustomerServicePage } from "@/components/customer-service/CustomerServicePage";

export default function ComplaintsPage() {
  return (
    <Suspense fallback={<p role="status" className="p-6 text-center">جارٍ التحميل…</p>}>
      <CustomerServicePage sourcePath="/complaints" />
    </Suspense>
  );
}
