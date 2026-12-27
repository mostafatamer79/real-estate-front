"use client";

import { useId, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { ChartNoAxesCombined, Landmark, MessageCircle, ClipboardCheck, FileSearch, CalendarDays } from "lucide-react";
import styles from "./login-cinematic-art.module.css";

const SECTIONS = [
  { id: "discover", index: "01", ar: "استكشف العقار", en: "Discover", captionAr: "استعراض الوحدات السكنية والمخططات المتاحة بوضوح.", captionEn: "Browse residences and available floor plans with clarity." },
  { id: "services", index: "02", ar: "الخدمات", en: "Services", captionAr: "طلب تقييم، تمويل، أو استشارة عقارية مخصصة.", captionEn: "Request valuation, financing, or tailored property advice." },
  { id: "followup", index: "03", ar: "المتابعة", en: "Follow up", captionAr: "متابعة طلباتك ومواعيدك من لوحة واحدة.", captionEn: "Track your requests and appointments in one place." },
] as const;

// Illustrative properties from the selected design, not live listings.
const PROPERTIES = [
  { ar: "فيلا حديثة — حي النرجس", en: "Modern villa — Al Narjis", rooms: 5, baths: 4, area: 320, price: "1,250,000", image: "/artworks/banan/unique-terrace.png" },
  { ar: "شقة فاخرة — حي الياسمين", en: "Luxury apartment — Al Yasmin", rooms: 3, baths: 2, area: 145, price: "780,000", image: "/artworks/banan/banan-penthouse-terrace.jpg" },
  { ar: "دوبلكس — حي الملقا", en: "Duplex — Al Malqa", rooms: 4, baths: 3, area: 260, price: "1,050,000", image: "/artworks/banan/banan-smart-district.jpg" },
] as const;

const SERVICES = [
  { icon: ChartNoAxesCombined, ar: "التقييم العقاري", en: "Property valuation", detailAr: "تقدير قيمة العقار لاتخاذ قرار أوضح.", detailEn: "Understand your property's value before your next decision." },
  { icon: Landmark, ar: "حلول التمويل", en: "Financing options", detailAr: "استكشاف خيارات التمويل المناسبة لاحتياجك.", detailEn: "Explore financing options suited to your needs." },
  { icon: MessageCircle, ar: "الاستشارات العقارية", en: "Property advisory", detailAr: "اطلب استشارة مخصصة لخطوتك القادمة.", detailEn: "Request tailored advice for your next move." },
] as const;

const FOLLOWUP = [
  { icon: ClipboardCheck, ar: "إرسال الطلب", en: "Submit a request", detailAr: "حدد الخدمة وأضف تفاصيل احتياجك.", detailEn: "Choose a service and share what you need." },
  { icon: FileSearch, ar: "متابعة المستجدات", en: "Follow the updates", detailAr: "راجع حالة طلبك وتواصل بشأن تفاصيله.", detailEn: "Review your request status and discuss the details." },
  { icon: CalendarDays, ar: "إدارة المواعيد", en: "Manage appointments", detailAr: "تابع مواعيدك والخطوات التالية من مكان واحد.", detailEn: "Keep track of appointments and next steps in one place." },
] as const;

export default function LoginCinematicArt({ language }: { language: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const id = useId();
  const isArabic = language === "ar";

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SECTIONS.length - 1;
    else if (event.key === "ArrowRight") next = (activeIndex + (isArabic ? -1 : 1) + SECTIONS.length) % SECTIONS.length;
    else if (event.key === "ArrowLeft") next = (activeIndex + (isArabic ? 1 : -1) + SECTIONS.length) % SECTIONS.length;
    else return;
    event.preventDefault();
    setActiveIndex(next);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab-index="${next}"]`)?.focus();
  }

  return (
    <div className={styles.artRoot} dir={isArabic ? "rtl" : "ltr"}>
      {SECTIONS.map((section, index) => (
        <div key={section.id} id={`${id}-panel-${section.id}`} role="tabpanel" aria-labelledby={`${id}-tab-${section.id}`} hidden={activeIndex !== index} tabIndex={0} className={styles.panel}>
          {section.id === "discover" ? (
            <>
              <ul className={styles.cardList} aria-label={isArabic ? "نماذج عقارية" : "Property examples"}>
                {PROPERTIES.map(property => (
                  <li key={property.en} className={styles.propertyCard}>
                    <Image src={property.image} width={76} height={68} sizes="76px" alt="" className={styles.thumbnail} />
                    <div className={styles.propertyDetails}>
                      <h3>{isArabic ? property.ar : property.en}</h3>
                      <ul className={styles.specs}>
                        <li>{property.rooms} {isArabic ? "غرف" : "beds"}</li>
                        <li>{property.baths} {isArabic ? "حمامات" : "baths"}</li>
                        <li>{property.area} {isArabic ? "م²" : "m²"}</li>
                      </ul>
                    </div>
                    <p className={styles.price}><bdi>{property.price}</bdi> <span>{isArabic ? "ر.س" : "SAR"}</span></p>
                  </li>
                ))}
              </ul>
              <p className={styles.exampleNote}>{isArabic ? "العقارات والأسعار أمثلة توضيحية." : "Properties and prices are illustrative examples."}</p>
            </>
          ) : (
            <ul className={styles.cardList}>
              {(section.id === "services" ? SERVICES : FOLLOWUP).map((item, itemIndex) => (
                <li key={item.en} className={styles.infoCard}>
                  <span className={styles.iconTile}><item.icon size={24} aria-hidden="true" /></span>
                  <div className={styles.propertyDetails}>
                    <h3>{isArabic ? item.ar : item.en}</h3>
                    <p>{isArabic ? item.detailAr : item.detailEn}</p>
                  </div>
                  <span className={styles.stepNumber} aria-hidden="true">0{itemIndex + 1}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <div role="tablist" aria-label={isArabic ? "أقسام الاستعراض" : "Explore the platform"} className={styles.tabList} onKeyDown={handleKeyDown}>
        {SECTIONS.map((section, index) => (
          <button key={section.id} id={`${id}-tab-${section.id}`} type="button" role="tab" data-tab-index={index} aria-selected={activeIndex === index} aria-controls={`${id}-panel-${section.id}`} tabIndex={activeIndex === index ? 0 : -1} onClick={() => setActiveIndex(index)} className={`${styles.tabButton} ${activeIndex === index ? styles.tabActive : ""}`}>
            <span className={styles.tabIndex} dir="ltr">{section.index}</span>
            <span>{isArabic ? section.ar : section.en}</span>
          </button>
        ))}
      </div>
      <p className={styles.caption} aria-live="polite">{isArabic ? SECTIONS[activeIndex].captionAr : SECTIONS[activeIndex].captionEn}</p>
    </div>
  );
}
