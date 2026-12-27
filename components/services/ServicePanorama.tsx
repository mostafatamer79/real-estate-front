"use client";

import { useRef, useState, useEffect, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ClipboardList, Grid2X2, Search, X } from "lucide-react";
import { searchText, type DirectoryCategory, type DirectoryItem } from "@/lib/service-directory";
import { sceneFor } from "./panorama-scenes";
import styles from "./service-panorama.module.css";

interface Props {
  categories: DirectoryCategory[];
  ar: boolean;
  admin: boolean;
  requestsHref: string;
  requestsLabel: string;
}

const featured = new Map([
  ["postPurchase", "تنسيق حدائق"], ["legal", "العقود"], ["construction", "تصميم هندسي"],
]);

const tabs = new Map([
  ["postPurchase", ["ما بعد الشراء", "After purchase"]], ["legal", ["القانونية", "Legal"]],
  ["construction", ["البناء والمقاولات", "Construction"]], ["marketing", ["التسويق", "Marketing"]],
  ["other", ["أخرى", "Other"]],
]);

function reveal(element: HTMLElement | null) {
  if (!element || !element.parentElement) return;
  const rail = element.parentElement;
  const box = element.getBoundingClientRect();
  const view = rail.getBoundingClientRect();
  if (box.left >= view.left && box.right <= view.right) return;
  rail.scrollBy({ left: box.left - view.left + (box.width - view.width) / 2,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export default function ServicePanorama({ categories, ar, admin, requestsHref, requestsLabel }: Props) {
  const params = useSearchParams();
  const selection = { type: params.get("type"), name: params.get("service") };
  const [query, setQuery] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{x: number; y: number} | null>(null);
  const currentTab = useRef<HTMLButtonElement>(null);
  const currentItem = useRef<HTMLButtonElement>(null);
  const category = categories.find(c => c.id === selection.type) ?? categories.find(c => c.services.length) ?? categories[0];
  const rank = (item: DirectoryItem) => {
    if (item.name === featured.get(category.id)) return 0;
    if (item.name === "أخرى") return 3;
    if (item.name === "الغاز") return 2;
    return 1;
  };
  const services = [...category.services].sort((a,b) =>
    Number(a.soon) - Number(b.soon) || rank(a) - rank(b));
  const selected = services.find(s => s.name === selection.name) ?? services[0];
  const index = services.indexOf(selected);
  const scene = selected && sceneFor(category.id, selected, ar);
  const Next = ar ? ArrowLeft : ArrowRight;
  const Prev = ar ? ArrowRight : ArrowLeft;
  const action = ar ? "اطلب الخدمة" : "Request service";
  const soon = ar ? "قريبًا" : "Coming soon";
  const preview = ar ? "معاينة الإدارة" : "Admin preview";
  const search = ar ? "ابحث عن خدمة" : "Find a service";

  useEffect(() => {
    reveal(currentTab.current);
    reveal(currentItem.current);
  }, [category.id, selected?.name, ar]);

  function choose(type: string, name: string | null = null) {
    const url = new URL(window.location.href);
    url.searchParams.set("type", type);
    if (name) url.searchParams.set("service", name);
    else url.searchParams.delete("service");
    window.history.replaceState(null, "", url);
  }
  function move(delta: number) {
    if (services.length < 2) return;
    choose(category.id, services[(index + delta + services.length) % services.length].name);
  }
  function onSwipe(e: PointerEvent) {
    const origin = start.current;
    start.current = null;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - origin.y) * 1.5) {
      move(Math.sign(dx) * (ar ? 1 : -1));
    }
  }
  function showSearch() {
    setQuery("");
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }
  function formLink(item: DirectoryItem) {
    return { href: item.href + "&from=panorama", prefetch: false, onNavigate: () => dialog.current?.close() };
  }

  const terms = searchText(query ?? "").split(/\s+/);
  const results = query === null ? [] : categories.flatMap(c => c.services.map(item => {
    const look = sceneFor(c.id, item, ar);
    const text = searchText([c.title, item.name, item.label, look.title, look.description].join(" "));
    return { item, c, look, text };
  })).filter(({text}) => terms.every(term => text.includes(term)));

  return <section className={styles.panorama} dir={ar ? "rtl" : "ltr"} aria-label={ar ? "خدمات المنصة" : "Platform services"}
    onKeyDown={e => {
      if (dialog.current?.open || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "/") { e.preventDefault(); showSearch(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        move((e.key === "ArrowLeft") === ar ? 1 : -1);
        if (currentItem.current?.parentElement?.contains(e.target as Node)) {
          requestAnimationFrame(() => currentItem.current?.focus({ preventScroll: true }));
        }
      }
    }}>
    <header className={styles.header}>
      <Link href="/details" className={styles.brand} aria-label={ar ? "العودة للمنصة" : "Back to platform"}>
        <Prev size={18} /><Image alt="" width={80} height={70} src="/artworks/banan/brand.png" unoptimized />
      </Link>
      <nav aria-label={ar ? "أقسام الخدمات" : "Categories"}>
        {categories.map(c => <button key={c.id} id={"category-" + c.id} ref={c===category ? currentTab : null}
          aria-pressed={c===category} aria-label={c.title} onClick={() => choose(c.id)}>
          {tabs.get(c.id)?.[ar ? 0 : 1] ?? c.title}
        </button>)}
      </nav>
      <button className={styles.search} aria-label={search} onClick={showSearch}><Search size={18} />{search}</button>
    </header>
    <div className={styles.hero}
      onPointerDown={e => {
        if (e.isPrimary && e.pointerType !== "mouse" && !(e.target as Element).closest("a")) {
          start.current = { x: e.clientX, y: e.clientY };
        }
      }}
      onPointerUp={onSwipe} onPointerCancel={() => {start.current = null;}}>
      <div className={styles.copy} key={category.id + "/" + selected?.name}>
        <p className={styles.category}>{category.title}</p>
        <h1 data-long={(scene?.title.length ?? 0) > 17} dir="auto">{scene?.title ?? (ar ? "لا توجد خدمات متاحة" : "No services available")}</h1>
        <p className={styles.description} dir="auto">{scene?.description || category.description}</p>
      </div>
      <div className={styles.actions}>
        {selected && (selected.soon && !admin ? <span className={styles.soon}>{soon}</span> :
          <Link className={styles.request} {...formLink(selected)}>
            {selected.soon ? preview : action}<Next size={19} />
          </Link>)}
        <Link className={styles.track} href={requestsHref} prefetch={false}><ClipboardList size={19}/>{requestsLabel}</Link>
      </div>
    </div>
    <div className={styles.dock}>
      <div className={styles.controls}>
        <Link href="/services?view=cards" className={styles.gridLink}><Grid2X2 size={18}/>{ar ? "عرض البطاقات" : "Card view"}</Link>
        {services.length > 0 && <>
          <span className="sr-only" aria-live="polite">{scene.title}</span>
          <button disabled={services.length<2} onClick={() => move(-1)} aria-label={ar?"الخدمة السابقة":"Previous service"}><Prev size={20}/></button>
          <button disabled={services.length<2} onClick={() => move(1)} aria-label={ar?"الخدمة التالية":"Next service"}><Next size={20}/></button>
        </>}
      </div>
      <div className={styles.choices} role="group" aria-label={category.title}>
        {services.map(s => {
          const look = sceneFor(category.id,s,ar);
          return <button key={s.key} aria-pressed={s===selected} title={s.label} aria-label={s.label+(s.soon?" · "+soon:"")}
            ref={s===selected ? currentItem : null} onClick={() => choose(category.id,s.name)}>
            <look.icon size={26} strokeWidth={1.6} aria-hidden="true" />
            <span>{look.title}</span>
            {s.soon && <small>{soon}</small>}
          </button>;
        })}
      </div>
    </div>
    <dialog ref={dialog} onClose={() => setQuery(null)} className={styles.find} aria-label={search}>
      <div className={styles.field}><Search size={21}/><input type="search" aria-label={search} placeholder={ar ? "ابحث في كل الأقسام" : "Search all categories"}
        value={query ?? ""} onChange={e => setQuery(e.target.value)}/>
        <button aria-label={ar ? "إغلاق" : "Close"} onClick={()=> dialog.current?.close()}><X size={21}/></button>
      </div>
      <div className={styles.results} key={query}>
        {results.map(({c,item,look})=>{
          const content = <><look.icon size={24} strokeWidth={1.6} aria-hidden="true" /><span>{item.label}<small>{c.title}</small></span></>;
          if(item.soon && !admin) return <div key={item.href} aria-disabled="true">{content}<small>{soon}</small></div>;
          return <Link key={item.href} {...formLink(item)}>{content}{item.soon && <small>{preview}</small>}<Next size={18}/></Link>;
        })}
        {!results.length && <p role="status">{ar ? "لم نجد خدمة بهذا الاسم. جرّب كلمة أخرى." : "No results. Try another search."}</p>}
      </div>
    </dialog>
  </section>;
}
