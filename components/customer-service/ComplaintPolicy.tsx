"use client";

import { useEffect, useState, type FormEvent } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Policy = {
  procedureAr: string;
  procedureEn: string;
  timeframeAr: string;
  timeframeEn: string;
};

const endpoint = "/customer-service/feedback/complaint-policy";
const fields = [
  { key: "procedureAr", label: "آلية معالجة الشكاوى", lang: "ar", limit: 2000 },
  { key: "procedureEn", label: "Complaint handling procedure", lang: "en", limit: 2000 },
  { key: "timeframeAr", label: "مدة معالجة الشكوى والرد عليها", lang: "ar", limit: 250 },
  { key: "timeframeEn", label: "Complaint handling and response time", lang: "en", limit: 250 },
] as const;

export function ComplaintPolicy({ ar, editable = false }: { ar: boolean; editable?: boolean }) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    const controller = new AbortController();
    api.get<{ data: Policy }>(endpoint, { signal: controller.signal })
      .then(({ data }) => {
        if (!data.data) throw new Error("Missing complaint policy");
        if (!controller.signal.aborted) setPolicy(data.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  if (failed) return (
    <p role="alert" className="text-sm">
      {ar ? "تعذّر تحميل آلية معالجة الشكاوى." : "Could not load the complaint procedure."}{" "}
      <button type="button" className="underline" onClick={() => {
        setFailed(false);
        setAttempt(attempt + 1);
      }}>{ar ? "إعادة المحاولة" : "Retry"}</button>
    </p>
  );

  if (!policy) return <p role="status">{ar ? "جارٍ تحميل آلية المعالجة…" : "Loading complaint procedure…"}</p>;

  if (!editable) return (
    <section className="space-y-3 text-sm leading-7 [overflow-wrap:anywhere]">
      <h2 className="font-black">{ar ? "آلية معالجة الشكاوى" : "How we handle complaints"}</h2>
      <p className="whitespace-pre-line">{ar ? policy.procedureAr : policy.procedureEn}</p>
      <h2 className="border-t pt-3 font-black">{ar ? "مدة معالجة الشكوى والرد عليها" : "Complaint handling and response time"}</h2>
      <p className="whitespace-pre-line">{ar ? policy.timeframeAr : policy.timeframeEn}</p>
    </section>
  );

  const saving = saveState === "saving";
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaveState("saving");
    try {
      const { data } = await api.patch<{ data: Policy }>(endpoint, policy);
      if (!data.data) throw new Error("Missing updated complaint policy");
      setPolicy(data.data);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  };

  return (
    <form onSubmit={save} className="mt-4 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map(({ key, label, lang, limit }) => (
          <label key={key} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-2 text-sm font-semibold">
            <span>{label}</span>
            <Textarea required maxLength={limit} rows={limit === 250 ? 3 : 7} disabled={saving}
              value={policy[key]} onChange={event => {
                setPolicy({ ...policy, [key]: event.target.value });
                setSaveState("idle");
              }} />
          </label>
        ))}
      </div>
      <Button type="submit" disabled={saving || fields.some(({ key }) => !policy[key].trim())}>
        {saving ? (ar ? "جارٍ الحفظ…" : "Saving…") : (ar ? "حفظ ونشر التعديلات" : "Save and publish")}
      </Button>
      {saveState === "saved" && <p role="status">{ar ? "تم تحديث صفحة الشكاوى." : "Complaints page updated."}</p>}
      {saveState === "error" && <p role="alert">{ar ? "تعذّر الحفظ. حاول مرة أخرى." : "Could not save. Try again."}</p>}
    </form>
  );
}
