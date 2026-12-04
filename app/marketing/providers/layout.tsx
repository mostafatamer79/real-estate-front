import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata(
  "/marketing/providers",
  "مزودو التسويق العقاري",
  "مساحة مزودي خدمات التسويق العقاري المعتمدين وفريق الإدارة.",
  { index: false },
);

export default function MarketingProvidersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
