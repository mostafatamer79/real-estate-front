import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata("/internal", "بوابة الموظفين", "بوابة موظفي الوساطة الرقمية.", { index: false });

import React, { Suspense } from "react";
import "./workspace.css";
import "./department-tabs.css";

export default function InternalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-internal-workspace>
      <Suspense fallback={<div className="calm-page calm-screen min-h-screen bg-muted" />}>
        {children}
      </Suspense>
    </div>
  );
}
