import { IP_KEY } from "@/lib/default-info-content";
import type { PolicyTab } from "@/lib/policy-content";

export function IntellectualProperty({ text }: { text: string }) {
  const groups: { numbered: boolean; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const prefix = /^\s*[0-9٠-٩]+[.)-]\s*/;
    const numbered = prefix.test(line);
    if (groups.at(-1)?.numbered !== numbered) groups.push({ numbered, lines: [] });
    groups[groups.length - 1].lines.push(line.replace(prefix, ""));
  }
  return groups.map(({ numbered, lines }, i) => numbered
    ? <ol key={i} className="list-decimal space-y-3 ps-6">{lines.map((line, j) => <li key={j}>{line}</li>)}</ol>
    : <p key={i} className="whitespace-pre-line">{lines.join("\n")}</p>);
}

export function PolicyDocument({ ar, tab, compact = false }: {
  ar: boolean;
  tab: PolicyTab;
  compact?: boolean;
}) {
  return (
    <article className={compact ? "space-y-8" : "calm-panel rounded-3xl border bg-card p-5 sm:p-9 space-y-8"}>
      {!compact && <h1 className="text-2xl font-black">{tab.title}</h1>}
      {tab.sections.map(section => (
        <section key={section.key} id={compact ? undefined : section.key} data-policy-section={section.key}
          className="scroll-mt-28 space-y-6 leading-8 break-words">
          {tab.key !== IP_KEY && <h2 className="border-b pb-3 text-xl font-black">{section.title}</h2>}
          {section.blocks.map(block => {
            const label = ar ? block.labelAr : block.labelEn;
            const text = ar ? block.textAr : block.textEn;
            return (
              <div key={block.id} className="space-y-3">
                {label && <h3 className="font-bold text-lg">{label}</h3>}
                {tab.key === IP_KEY ? <IntellectualProperty text={text} /> : <p className="whitespace-pre-line">{text}</p>}
              </div>
            );
          })}
        </section>
      ))}
    </article>
  );
}
