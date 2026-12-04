import { Suspense } from "react";
import DepartmentProvidersWorkspace from "@/components/providers/DepartmentProvidersWorkspace";

export default function MarketingProvidersPage() {
  return (
    <Suspense fallback={<p role="status" className="p-6">جارٍ التحميل…</p>}>
      <DepartmentProvidersWorkspace destination="marketing" />
    </Suspense>
  );
}
