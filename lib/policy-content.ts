import type { InfoBlock, InfoTab } from "@/lib/api";
import { IP_KEY } from "@/lib/default-info-content";

export const policyGroups = [
  { key: "terms", titleAr: "الاتفاقيات والسياسات", titleEn: "Agreements and policies", sources: ["terms", "usage", "privacy"] },
  { key: IP_KEY, titleAr: "سياسة الملكية الفكرية", titleEn: "Intellectual property policy", sources: [IP_KEY] },
] as const;

export type PolicyTab = {
  key: "terms" | typeof IP_KEY;
  title: string;
  sections: { key: string; title: string; blocks: InfoBlock[] }[];
};

export function policyTabs(tabs: InfoTab[], blocks: InfoBlock[], ar: boolean): PolicyTab[] {
  const articles = (key: string) => {
    const source = tabs.find(tab => tab.key === key && tab.isVisible !== false);
    if (!source) return [];
    return blocks.filter(block => block.tabId === source.id && (ar ? block.textAr : block.textEn).trim())
      .sort((a, b) => a.sortOrder - b.sortOrder);
  };

  return policyGroups.map(group => {
    const title = ar ? group.titleAr : group.titleEn;
    const sections = group.key === IP_KEY
      ? [{ key: IP_KEY, title, blocks: articles(IP_KEY) }]
      : [
          { key: "terms", title: ar ? "الشروط والأحكام" : "Terms and conditions", blocks: articles("terms") },
          { key: "usage", title: ar ? "سياسة الخصوصية والاستخدام" : "Privacy and usage policy", blocks: [...articles("usage"), ...articles("privacy")] },
        ];
    return { key: group.key, title, sections: sections.filter(section => section.blocks.length > 0) };
  }).filter(tab => tab.sections.length > 0);
}

export function isPrivacyLink(tab?: string | null) {
  const key = tab?.trim().toLowerCase();
  return key === "privacy" || key === "usage";
}
