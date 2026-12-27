"use client";

import { toast } from "sonner";
import { policyGroups, type PolicyTab } from "@/lib/policy-content";
import { IP_KEY } from "@/lib/default-info-content";
import { IntellectualProperty } from "@/components/PolicyDocument";
import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { infoContentApi, type InfoBlock, type InfoTab } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { GripVertical, Plus, RefreshCcw, Trash2, Pencil, ChevronUp, ChevronDown, Scale, FileText, CheckCircle2 } from "lucide-react";

const sectionTitles: Record<string, [string, string]> = {
  terms: ["الشروط والأحكام", "Terms and conditions"],
  usage: ["بنود الاستخدام", "Usage articles"],
  privacy: ["بنود الخصوصية", "Privacy articles"],
  [IP_KEY]: ["سياسة الملكية الفكرية", "Intellectual property policy"],
};

type ConfirmState =
  | { type: "deleteBlock"; id: string; title: string; desc: string }
  | null;

export default function AdminInfoContentPage() {
  const { language } = useLanguage();
  const isRtl = language === "ar";
  const { t } = useLanguage();
  const confirmDialog = useConfirmDialog();

  const [tabs, setTabs] = useState<InfoTab[]>([]);
  const [blocks, setBlocks] = useState<InfoBlock[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);

  const [savingVisibility, setSavingVisibility] = useState(false);

  // Block form
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blockForm, setBlockForm] = useState({ labelAr: "", labelEn: "", textAr: "", textEn: "", sortOrder: 0 });
  const [savingBlock, setSavingBlock] = useState(false);

  const editorRef = React.useRef<HTMLFieldSetElement>(null);
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);

  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const { data } = await infoContentApi.getAdmin();
      const nextTabs = data.tabs.filter(tab => Object.hasOwn(sectionTitles, tab.key));
      setTabs(nextTabs);
      setBlocks(data.blocks);
      setSelectedTabId(current => nextTabs.some(tab => tab.id === current) ? current :
        nextTabs.find(tab => tab.key === "terms")?.id ?? nextTabs[0]?.id ?? null);
    } catch {
      toast.error(isRtl ? "تعذر تحميل بنود السياسات" : "Could not load policy articles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetBlockForm = () => {
    setEditingBlockId(null);
    setBlockForm({ labelAr: "", labelEn: "", textAr: "", textEn: "", sortOrder: 0 });
  };

  const nextSortOrder = (items: Array<{ sortOrder?: number | null }>) => {
    if (!items || items.length === 0) return 0;
    const max = Math.max(...items.map((x) => Number(x.sortOrder ?? 0)));
    return Number.isFinite(max) ? max + 1 : items.length;
  };

  const moveInArray = <T,>(arr: T[], from: number, to: number) => {
    if (to < 0 || to >= arr.length) return arr;
    const copy = arr.slice();
    const [it] = copy.splice(from, 1);
    copy.splice(to, 0, it);
    return copy;
  };

  const selectedTab = tabs.find((t) => t.id === selectedTabId) || null;
  const sectionTitle = selectedTab ? sectionTitles[selectedTab.key][isRtl ? 0 : 1] : "";
  const allHidden = tabs.every(tab => tab.isVisible === false);
  const blocksForTab = useMemo(() => blocks.filter((b) => b.tabId === selectedTabId).slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)), [blocks, selectedTabId]);

  const editLabel = isRtl ? "تعديل المحتوى" : "Edit content";
  const editingBlock = blocksForTab.find(block => block.id === editingBlockId);
  const canLeaveEditor = async () => {
    if (savingBlock) return false;
    const fields = ["labelAr", "labelEn", "textAr", "textEn"] as const;
    if (fields.every(key => blockForm[key] === (editingBlock?.[key] ?? ""))) return true;
    return confirmDialog({
      title: isRtl ? "تجاهل التعديلات غير المحفوظة؟" : "Discard unsaved changes?",
      confirmLabel: isRtl ? "تجاهل التعديلات" : "Discard changes",
      cancelLabel: isRtl ? "متابعة التعديل" : "Keep editing",
    });
  };

  const selectSection = async (key: string) => {
    const tab = tabs.find(item => item.key === key);
    if (!tab || tab.id === selectedTabId || !(await canLeaveEditor())) return;
    resetBlockForm();
    setSelectedTabId(tab.id);
    if (key === IP_KEY) {
      const first = blocks.find(block => block.tabId === tab.id);
      if (first) startEditBlock(first);
    }
  };

  const setVisibility = async (target: PolicyTab["key"] | "all", visible: boolean) => {
    if (savingVisibility) return;
    setSavingVisibility(true);
    try {
      await infoContentApi.setVisibility(target, visible);
      const group = policyGroups.find(item => item.key === target);
      setTabs(current => current.map(tab => !group || group.sources.some(key => key === tab.key)
        ? { ...tab, isVisible: visible } : tab));
      toast.success(isRtl ? "تم تحديث الظهور" : "Visibility updated");
    } catch {
      toast.error(isRtl ? "تعذر تحديث الظهور" : "Could not update visibility");
    } finally {
      setSavingVisibility(false);
    }
  };

  const startEditBlock = (block: InfoBlock) => {
    setEditingBlockId(block.id);
    setBlockForm({ labelAr: block.labelAr, labelEn: block.labelEn, textAr: block.textAr, textEn: block.textEn, sortOrder: block.sortOrder ?? 0 });
  };

  const openEditor = async (block?: InfoBlock) => {
    if (block?.id !== editingBlockId) {
      if (!(await canLeaveEditor())) return;
      if (block) startEditBlock(block);
      else resetBlockForm();
    }
    requestAnimationFrame(() => {
      const editor = editorRef.current;
      editor?.scrollIntoView({ block: "start" });
      editor?.querySelector<HTMLElement>(block ? (isRtl ? "#content-ar" : "#content-en") : "input")?.focus({ preventScroll: true });
    });
  };

  const submitBlock = async () => {
    if (!selectedTabId || savingBlock || (editingBlockId && !editingBlock)) return;
    setSavingBlock(true);
    try {
      if (editingBlockId) {
        const { labelAr, labelEn, textAr, textEn } = blockForm;
        await infoContentApi.updateBlock(editingBlockId, { labelAr, labelEn, textAr, textEn });
      }
      else await infoContentApi.createBlock({ ...blockForm, tabId: selectedTabId, sortOrder: nextSortOrder(blocksForTab) });
      await loadAll();
      resetBlockForm();
      toast.success(isRtl ? "تم حفظ البند" : "Article saved");
    } catch {
      toast.error(isRtl ? "تعذر تأكيد الحفظ. راجع المحتوى وحاول مجددًا." : "Could not confirm the save. Check the content and try again.");
    } finally {
      setSavingBlock(false);
    }
  };

  const persistBlockOrder = async (next: InfoBlock[]) => {
    if (!selectedTabId) return;
    // optimistic update
    setBlocks((prev) => {
      const other = prev.filter((b) => b.tabId !== selectedTabId);
      return [...other, ...next];
    });
    try {
      await infoContentApi.reorderBlocks(selectedTabId, next.map((b) => b.id));
      await loadAll();
    } catch {
      await loadAll();
    }
  };

  const resetDefaults = async () => {
    const ok = await confirmDialog({
      title: isRtl ? "سيتم استبدال المحتوى بالافتراضي. متابعة؟" : "This will replace content with defaults. Continue?",
      confirmLabel: isRtl ? "متابعة" : "Continue",
      cancelLabel: isRtl ? "إلغاء" : "Cancel",
    });
    if (!ok) return;
    await infoContentApi.resetDefaults();
    await loadAll();
    resetBlockForm();
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setConfirmLoading(true);
    try {
      await infoContentApi.deleteBlock(confirm.id);
      await loadAll();
      if (editingBlockId === confirm.id) resetBlockForm();
    } catch {
      toast.error(isRtl ? "تعذر حذف البند" : "Could not delete article");
    } finally {
      setConfirmLoading(false);
      setConfirm(null);
    }
  };

  return (
    <div className="p-6 lg:p-4 sm:p-8 space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-card dark:bg-slate-900 text-foreground dark:text-white text-[9px] font-black uppercase tracking-widest">
            <Scale className="w-3 h-3" />
            {t("admin.info_content.title") || (isRtl ? "المحتوى القانوني" : "Legal / Info Content")}
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950">
            {t("admin.info_content.subtitle") || (isRtl ? "إدارة صفحة المعلومات" : "Manage /info page")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" className="h-9 rounded-xl text-[10px] font-black uppercase tracking-widest" onClick={resetDefaults}>
            {t("admin.customer_service.loadDefaults") || (isRtl ? "تحميل الافتراضي" : "Load defaults")}
          </Button>
          <Button type="button" variant="outline" className="h-9 rounded-xl" onClick={loadAll} disabled={loading}>
            <RefreshCcw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {tabs.length > 0 && (
          <Card className="border">
            <CardContent className="p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-black">{isRtl ? "ظهور السياسات" : "Policy visibility"}</h2>
                <Button type="button" variant="outline" disabled={loading || savingVisibility}
                  onClick={() => setVisibility("all", allHidden)}>
                  {allHidden ? (isRtl ? "إظهار جميع التبويبات" : "Show all tabs")
                    : (isRtl ? "إخفاء صندوق السياسات بالكامل" : "Hide the entire policy box")}
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {policyGroups.map(group => {
                  const active = group.sources.some(key => key === selectedTab?.key);
                  const visible = tabs.some(tab => group.sources.some(key => key === tab.key) && tab.isVisible !== false);
                  const label = isRtl ? group.titleAr : group.titleEn;
                  return (
                    <div key={group.key} className={`flex items-center gap-2 rounded-xl border p-3 ${active ? "border-foreground bg-muted" : ""}`}>
                      <button type="button" className="flex-1 text-start font-bold py-2" aria-pressed={active}
                        onClick={() => selectSection(group.key)}>{label}</button>
                      <Button type="button" variant="outline" size="sm" disabled={loading || savingVisibility}
                        onClick={() => setVisibility(group.key, !visible)}>
                        {visible ? (isRtl ? "إخفاء" : "Hide") : (isRtl ? "إظهار" : "Show")}
                        <span className="sr-only">{label}</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
              {selectedTab && selectedTab.key !== IP_KEY && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {isRtl ? "تظهر بنود الاستخدام والخصوصية معًا تحت سياسة الخصوصية والاستخدام." :
                      "Usage and privacy articles appear together under Privacy and usage policy."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {policyGroups[0].sources.map(key => (
                      <Button key={key} type="button" variant={selectedTab.key === key ? "default" : "outline"}
                        aria-pressed={selectedTab.key === key} onClick={() => selectSection(key)}>
                        {sectionTitles[key][isRtl ? 0 : 1]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab Focus: Editor & Preview */}
        {selectedTabId && selectedTab && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
            {/* Left: Editor (Blocks List + Form) */}
            <Card className="border">
              <CardContent className="p-4 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-black text-lg">
                    {isRtl ? "إدارة بنود " : "Manage "}{sectionTitle}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" className="rounded-xl bg-[#205a89] text-white hover:bg-[#153f62]"
                      disabled={savingBlock || !blocksForTab.length} onClick={() => openEditor(editingBlock ?? blocksForTab[0])}>
                      <Pencil />{editLabel}
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="rounded-xl" disabled={savingBlock} onClick={() => openEditor()}>
                      <Plus />{isRtl ? "عنصر جديد" : "New Block"}
                    </Button>
                  </div>
                </div>

                {selectedTab.key === IP_KEY && (
                  <div className="space-y-2 rounded-xl bg-muted p-4 text-sm leading-6">
                    <p>{isRtl ? "اكتب كل التزام في سطر مستقل يبدأ برقمه ونقطة. يظهر النص في تبويب الملكية الفكرية فقط." : "Start each numbered clause on a new line with a number and a period. Changes appear only in the intellectual property tab."}</p>
                    <a href="/info?tab=intellectual-property" target="_blank" rel="noopener noreferrer" className="underline">
                      {isRtl ? "عرض السياسة المنشورة" : "View published policy"}
                    </a>
                  </div>
                )}
                {/* Block Form */}
                <fieldset ref={editorRef} disabled={savingBlock} className="calm-panel min-w-0 scroll-mt-24 p-4 border rounded-xl bg-muted space-y-4">
                  <div className="text-sm font-black">
                    {editingBlockId ? editLabel : (isRtl ? "إضافة بند جديد" : "Add New Block")}
                  </div>
                  {blocksForTab.length > 1 && (
                    <label className="block space-y-2 text-sm font-bold">
                      <span>{isRtl ? "اختر البند للتعديل" : "Choose an article to edit"}</span>
                      <select className="block w-full min-w-0 rounded-lg border bg-card p-2 text-sm"
                        value={editingBlockId ?? ""} onChange={e => openEditor(blocksForTab.find(b => b.id === e.target.value))}>
                        <option value="" disabled>{isRtl ? "اختر بندًا" : "Choose an article"}</option>
                        {blocksForTab.map((b, i) => <option key={b.id} value={b.id}>
                          {i + 1}. {(isRtl ? b.labelAr : b.labelEn) || (isRtl ? b.textAr : b.textEn).slice(0, 50)}
                        </option>)}
                      </select>
                    </label>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-black text-muted-foreground dark:text-slate-500">Label (AR) - اختياري</Label>
                      <Input value={blockForm.labelAr} onChange={(e) => setBlockForm((p) => ({ ...p, labelAr: e.target.value }))} className="bg-card" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-black text-muted-foreground dark:text-slate-500">Label (EN) - Optional</Label>
                      <Input value={blockForm.labelEn} onChange={(e) => setBlockForm((p) => ({ ...p, labelEn: e.target.value }))} dir="ltr" className="bg-card" />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="content-ar" className="text-xs font-bold">{isRtl ? "المحتوى بالعربية" : "Arabic content"}</Label>
                      <Textarea id="content-ar" dir="rtl" value={blockForm.textAr} onChange={(e) => setBlockForm((p) => ({ ...p, textAr: e.target.value }))} className={selectedTab.key === IP_KEY ? "min-h-72 bg-card leading-7" : "min-h-[120px] bg-card"} />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="content-en" className="text-xs font-bold">{isRtl ? "المحتوى بالإنجليزية" : "English content"}</Label>
                      <Textarea id="content-en" value={blockForm.textEn} onChange={(e) => setBlockForm((p) => ({ ...p, textEn: e.target.value }))} className={selectedTab.key === IP_KEY ? "min-h-72 bg-card leading-7" : "min-h-[120px] bg-card"} dir="ltr" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <Button type="button" className="h-9 rounded-xl bg-card dark:bg-slate-900 hover:bg-black text-foreground dark:text-white text-[10px] font-black uppercase tracking-widest" onClick={submitBlock} disabled={savingBlock || !blockForm.textAr.trim() || !blockForm.textEn.trim()}>
                      {savingBlock ? (t("common.loading") || (isRtl ? "جارٍ الحفظ..." : "Saving...")) : editingBlockId ? (isRtl ? "حفظ التعديلات" : "Save changes") : (t("common.add") || (isRtl ? "حفظ البند" : "Save Block"))}
                    </Button>
                    <Button type="button" variant="outline" className="h-9 rounded-xl text-[10px] font-black uppercase tracking-widest bg-card" onClick={() => openEditor()}>
                      {t("common.cancel") || (isRtl ? "إلغاء" : "Cancel")}
                    </Button>
                  </div>
                </fieldset>

                {/* Blocks List */}
                <div className="space-y-2">
                  <div className="text-sm font-black text-slate-800">{isRtl ? "البنود الحالية" : "Current Blocks"}</div>
                  {blocksForTab.length === 0 ? (
                    <div className="text-sm font-medium text-muted-foreground dark:text-slate-500 p-4 border border-dashed border rounded-xl text-center">
                      {isRtl ? "أضف بندًا جديدًا لعرضه في هذا القسم." : "Add an article to display this section."}
                    </div>
                  ) : (
                    <div className="calm-panel divide-y divide-slate-100 border border rounded-xl overflow-hidden bg-card">
                      {blocksForTab.map((b, idx) => (
                        <div
                          key={b.id}
                          className={`p-4 transition-colors ${editingBlockId === b.id ? "bg-muted" : "hover:bg-muted/50"}`}
                          draggable
                          onDragStart={() => setDragBlockId(b.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={async () => {
                            if (!dragBlockId || dragBlockId === b.id) return;
                            const from = blocksForTab.findIndex((x) => x.id === dragBlockId);
                            const to = blocksForTab.findIndex((x) => x.id === b.id);
                            if (from === -1 || to === -1) return;
                            setDragBlockId(null);
                            await persistBlockOrder(moveInArray(blocksForTab, from, to));
                          }}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="flex-1 min-w-0 flex items-start gap-3">
                              <div className="mt-1 text-muted-foreground dark:text-slate-300 cursor-grab active:cursor-grabbing hover:text-muted-foreground hover:dark:text-slate-500 transition-colors">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="shrink-0 text-[10px] font-black text-muted-foreground dark:text-slate-500 bg-muted px-1.5 py-0.5 rounded-md">
                                    #{idx + 1}
                                  </span>
                                  <div className="text-slate-900 font-bold text-sm truncate">{(isRtl ? b.labelAr : b.labelEn) || (isRtl ? "بدون عنوان" : "Untitled")}</div>
                                </div>
                                <div className="text-muted-foreground dark:text-slate-500 text-xs line-clamp-2 leading-relaxed">{isRtl ? b.textAr : b.textEn}</div>
                              </div>
                            </div>
                            <div className="flex items-center justify-end sm:justify-start flex-wrap gap-1.5 shrink-0 mt-3 sm:mt-0 pt-3 sm:pt-0 border-t sm:border-0 border-slate-100">
                               <Button type="button" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-slate-900" onClick={async () => {
                                 const i = blocksForTab.findIndex((x) => x.id === b.id);
                                 await persistBlockOrder(moveInArray(blocksForTab, i, i - 1));
                               }}>
                                 <ChevronUp className="w-4 h-4" />
                               </Button>
                               <Button type="button" variant="ghost" className="h-8 w-8 p-0 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-slate-900" onClick={async () => {
                                 const i = blocksForTab.findIndex((x) => x.id === b.id);
                                 await persistBlockOrder(moveInArray(blocksForTab, i, i + 1));
                               }}>
                                 <ChevronDown className="w-4 h-4" />
                               </Button>
                               <Button type="button" size="sm" variant="outline" onClick={() => openEditor(b)}>
                                 <Pencil />{editLabel}
                               </Button>
                               <Button
                                 disabled={savingBlock}
                                 aria-label={isRtl ? "حذف البند" : "Delete article"}
                                 type="button"
                                 variant="ghost"
                                 className="h-8 w-8 p-0 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-red-600 hover:bg-red-50"
                                 onClick={() =>
                                   setConfirm({
                                     type: "deleteBlock",
                                     id: b.id,
                                     title: t("admin.info_content.confirmDeleteBlockTitle") || (isRtl ? "حذف العنصر" : "Delete block"),
                                     desc: t("admin.info_content.confirmDeleteBlockDesc") || (isRtl ? "هل أنت متأكد من حذف هذا العنصر؟" : "Are you sure you want to delete this block?"),
                                   })
                                 }
                               >
                                 <Trash2 className="w-4 h-4" />
                               </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Right: Live Preview */}
            {blocksForTab.length > 0 && <Card className="border overflow-hidden bg-muted flex flex-col h-[70vh] min-h-[600px] lg:sticky lg:top-6">
              <div className="bg-card dark:bg-slate-900 p-3 text-center shrink-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground dark:text-white/70 flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {isRtl ? "معاينة البنود" : "Article preview"}
                </span>
              </div>
              
              <div className="flex-1 relative w-full overflow-hidden"
                style={{
                  backgroundImage: "url('/cover.jpeg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              >
                <div className="absolute inset-0 bg-muted dark:bg-card/20 pointer-events-none z-0" />
                <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-6 lg:p-4 sm:p-8 z-10 bg-transparent">
                  
                  {/* Preview Content matching Modal */}
                  <div className="calm-panel w-full sm:max-w-2xl mx-auto bg-card/80 backdrop-blur-md p-6 lg:p-4 sm:p-8 rounded-[1.25rem] shadow-sm dark:shadow-xl border border-border dark:border-white/40">
                    <div className="text-center mb-8">
                      <h1 className="text-xl sm:text-2xl font-black text-slate-900 mb-2">
                        {sectionTitle}
                      </h1>
                    </div>

                    {blocksForTab.map(saved => saved.id === editingBlockId ? {...saved, ...blockForm} : saved).map((block) => (
                        <div key={block.id} className="border-t pt-3 mt-4">
                          <Button type="button" size="sm" variant="outline" onClick={() => openEditor(block)}>
                            <Pencil />{editLabel}
                          </Button>
                          {((isRtl ? block.labelAr : block.labelEn) || "") && (
                            <div className="flex items-center gap-3 mb-4 mt-3">
                              <div className="p-2.5 rounded-xl bg-muted text-slate-600 flex items-center justify-center">
                                <FileText className="w-5 h-5" />
                              </div>
                              <h3 className="text-base font-black text-slate-900 tracking-tight">
                                {isRtl ? block.labelAr : block.labelEn}
                              </h3>
                            </div>
                          )}
                          
                          {selectedTab.key === IP_KEY ? (
                            <div className="space-y-3 text-sm leading-7"><IntellectualProperty text={isRtl ? block.textAr : block.textEn} /></div>
                          ) : ((isRtl ? block.textAr : block.textEn) || "").split('\n').map((line, idx) => {
                            if (!line.trim()) return null;
                            if (line.trim().startsWith('-') || line.trim().startsWith('*')) {
                              return (
                                <ul key={idx} className="space-y-3 mb-6 bg-muted p-5 rounded-2xl border border">
                                  <li className="flex items-start gap-3">
                                    <CheckCircle2 className="w-4 h-4 text-muted-foreground dark:text-slate-500 shrink-0 mt-0.5" />
                                    <span className="text-sm font-medium text-slate-700 leading-relaxed">{line.replace(/^[-*]/, '').trim()}</span>
                                  </li>
                                </ul>
                              );
                            }
                            return (
                              <p key={idx} className="text-sm font-medium text-slate-600 leading-relaxed mb-4">
                                {line}
                              </p>
                            );
                          })}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </Card>}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => {
          if (!v) setConfirm(null);
        }}
        title={confirm?.title || ""}
        description={confirm?.desc}
        confirmLabel={t("common.confirm") || (isRtl ? "تأكيد" : "Confirm")}
        cancelLabel={t("common.cancel") || (isRtl ? "إلغاء" : "Cancel")}
        destructive
        onConfirm={runConfirm}
        loading={confirmLoading}
      />
    </div>
  );
}
