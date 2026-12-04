import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata(
  "/services/legal/providers",
  "مزودو الخدمات القانونية والتوثيق",
  "مساحة مزودي الخدمات القانونية والموثقين المعتمدين وفريق الإدارة القانونية.",
  { index: false },
);

export default function LegalProvidersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
