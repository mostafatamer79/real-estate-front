"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { opinionApi } from "@/lib/api";
import { loginHref, safeReturnTo } from "@/lib/auth-navigation";
import HelpfulRating, { type HelpfulRatingFeedback } from "@/components/kokonutui/helpful-rating";
import { isPublicBrowsingPath } from "@/lib/seo";
import Footer from "@/app/src/components/Footer";
import NocheHero from "./NocheHero";
import HomeHeader from "./HomeHeader";
import HowItWorks from "./HowItWorks";
import PlatformOfferShowcase from "./PlatformOfferShowcase";
import { Mark, MarkerText } from "@/components/kokonutui/marker-text";
import "./portal-home.css";

type FeatureNodeId = "offers" | "services" | "internal" | "requests";

interface FeatureNode {
  id: FeatureNodeId;
  num: string;
  labelAr: string;
  labelEn: string;
  shortAr: string;
  shortEn: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  actionAr: string;
  actionEn: string;
  href: string;
  requiresAuth: boolean;
}

const FEATURE_NODES: FeatureNode[] = [
  {
    id: "offers",
    num: "01",
    labelAr: "اكتشف العقارات",
    labelEn: "Explore Properties",
    shortAr: "ابحث، قارن، واقترب",
    shortEn: "Search, compare, explore",
    titleAr: "اكتشف العقارات",
    titleEn: "Explore Properties",
    descriptionAr:
      "ابحث في العروض بحسب المدينة والحي والنوع والمساحة والسعر، وافتح الصور والموقع والمواصفات المتاحة.",
    descriptionEn:
      "Search property offers by city, district, type, area, and price, and view photos, locations, and full specifications.",
    actionAr: "استكشف العروض",
    actionEn: "Explore Offers",
    href: "/offers",
    requiresAuth: true,
  },
  {
    id: "services",
    num: "02",
    labelAr: "اطلب خدمة",
    labelEn: "Request a Service",
    shortAr: "من الاختيار إلى المتابعة",
    shortEn: "From selection to tracking",
    titleAr: "اطلب الخدمة المناسبة",
    titleEn: "Request the Right Service",
    descriptionAr:
      "اختر الخدمة، راجع متطلباتها، ثم أرسل بيانات طلبك ومرفقاته وتابع حالته من حسابك.",
    descriptionEn:
      "Select a service, review its requirements, submit your details and attachments, and track its status from your account.",
    actionAr: "استعرض الخدمات",
    actionEn: "Browse Services",
    href: "/services",
    requiresAuth: true,
  },
  {
    id: "internal",
    num: "03",
    labelAr: "نظّم أعمالك",
    labelEn: "Organize Operations",
    shortAr: "أملاكك وتفاصيلها",
    shortEn: "Properties & details",
    titleAr: "نظّم أعمالك العقارية",
    titleEn: "Organize Your Operations",
    descriptionAr:
      "مساحة عمل للفريق لإدارة العقارات والوحدات والمستأجرين والعقود والمدفوعات والصيانة، بحسب صلاحيات الحساب.",
    descriptionEn:
      "A team workspace for managing properties, units, tenants, contracts, payments, and maintenance based on account permissions.",
    actionAr: "افتح مساحة العمل",
    actionEn: "Open Workspace",
    href: "/internal",
    requiresAuth: true,
  },
  {
    id: "requests",
    num: "04",
    labelAr: "تابع طلباتك",
    labelEn: "Track Your Requests",
    shortAr: "خطوات واضحة في حسابك",
    shortEn: "Clear steps in your account",
    titleAr: "تابع التفاصيل من حسابك",
    titleEn: "Track Details in Your Account",
    descriptionAr:
      "راجع طلباتك ومحادثاتك وإشعاراتك، وتابع الملفات والفواتير المرتبطة بخدماتك.",
    descriptionEn:
      "Review your requests, conversations, and notifications, and follow files and invoices linked to your services.",
    actionAr: "افتح الطلبات",
    actionEn: "Open Requests",
    href: "/orders",
    requiresAuth: true,
  },
];

const BASE_SERVICE_IDS = [
  "postPurchase",
  "legal",
  "construction",
  "marketing",
  "other",
] as const;

const ABOUT_CAPABILITIES = [
  {
    titleAr: "المحفظة والمالية",
    titleEn: "Wallet & Financials",
    textAr:
      "راجع الفواتير والعمولات والمستندات والاستثمارات المرتبطة بحسابك، واحتفظ بتفاصيلها في مكان واحد.",
    textEn:
      "Keep invoices, commissions, documents, and investments together, with their details available in your account.",
    pointsAr: ["فواتير", "عمولات", "مستندات", "استثمارات"],
    pointsEn: ["Invoices", "Commissions", "Documents", "Investments"],
  },
  {
    titleAr: "منظومة الخدمات العقارية",
    titleEn: "Professional Real Estate Services",
    textAr:
      "اختر من خدمات ما بعد الشراء والخدمات القانونية والبناء والتسويق وغيرها، وراجع متطلبات كل خدمة قبل تقديم طلبك.",
    textEn:
      "Explore after-sales, legal, construction, marketing, and other property services. Review each service’s requirements before you apply.",
    pointsAr: [
      "خدمات ما بعد الشراء",
      "الخدمات القانونية",
      "البناء والمقاولات",
      "خدمات التسويق",
      "أخرى",
    ],
    pointsEn: ["After-sales", "Legal services", "Construction", "Marketing", "Other"],
  },
  {
    titleAr: "إدارة وطرح العروض",
    titleEn: "Property Offers & Listings",
    textAr:
      "أضف عروضك العقارية، وحدّث تفاصيلها، وتابع الملاحظات والتعديلات والمحادثات المرتبطة بها.",
    textEn:
      "Create and manage property listings, keep track of notes and revisions, and discuss the details through real-time chat.",
    pointsAr: ["إضافة عروض", "إدارة العروض", "ملاحظات وتعديل", "تواصل مرن ولحظي"],
    pointsEn: ["Create offers", "Offer management", "Notes & revisions", "Real-time chat"],
  },
  {
    titleAr: "طلبات الشراء والاستئجار",
    titleEn: "Property Requests & Inquiries",
    textAr:
      "وضّح متطلبات الشراء أو الاستئجار، وقدّم طلبك وتابع حالته، مع الرجوع إلى طلباتك السابقة عند الحاجة.",
    textEn:
      "Describe what you want to buy or rent, submit your request, track its status, and revisit earlier requests when needed.",
    pointsAr: ["إضافة طلبات", "متابعة حالة الطلب", "متطلبات العقار", "أرشيف الطلبات"],
    pointsEn: ["Submit requests", "Status tracking", "Property requirements", "Request archive"],
  },
];

const PLATFORM_OFFERS = [
  {
    num: "01",
    titleAr: "نظام الإدارة الداخلية",
    titleEn: "Internal Management System",
    descriptionAr:
      "منصة متخصصة للمكاتب والشركات العقارية لتنظيم أعمالهم، عروضهم، وأملاكهم بكفاءة.",
    descriptionEn:
      "A dedicated workspace for real estate offices and companies to organize their operations, listings, and properties efficiently.",
  },
  {
    num: "02",
    titleAr: "الخريطة التفاعلية",
    titleEn: "Interactive Map",
    descriptionAr:
      "أداة بصرية متطورة تتيح للمستخدمين استكشاف المناطق والوصول إلى تقارير دقيقة عن طبيعة كل حي.",
    descriptionEn:
      "An advanced visual tool enabling users to explore areas and access accurate reports on the character of every district.",
  },
  {
    num: "03",
    titleAr: "قسم الخدمات المتكامل",
    titleEn: "Integrated Services Hub",
    descriptionAr: "منظومة دعم شاملة تغطي كافة احتياجات العقار.",
    descriptionEn: "A comprehensive support ecosystem covering every real estate need.",
  },
  {
    num: "04",
    titleAr: "استقلالية العروض والطلبات",
    titleEn: "Independent Offers & Requests",
    descriptionAr:
      "فصل تام بين القسمين لضمان حوكمة البيانات، وضوح الرؤية، وسهولة الاستخدام.",
    descriptionEn:
      "Complete separation between offers and requests to ensure data governance, clarity of vision, and ease of use.",
  },
] as const;

const SECTION_HASHES = new Set([
  "portal",
  "platform",
  "service-door",
  "platform-offer",
  "about",
  "feedback",
  "contact",
]);

export default function PortalHome() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { t, language, toggleLanguage } = useLanguage();
  const { settings } = useSettings();
  const isAr = language === "ar";
  const isAdmin = user?.role === "admin";

  const [doorOpen, setDoorOpen] = useState(false);
  const [isEnteringDoor, setIsEnteringDoor] = useState(false);
  const [isInsideRoom, setIsInsideRoom] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [portalGeometry, setPortalGeometry] = useState({
    closedClip: "inset(160px 260px 160px 260px round 176px 176px 0px 0px)",
    originX: 50,
    originY: 50,
  });
  const [selectedServiceIndex, setSelectedServiceIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  // Feedback form state (wired to opinionApi)

  const mainRef = useRef<HTMLElement | null>(null);
  const doorSurroundRef = useRef<HTMLDivElement | null>(null);
  const doorInnerRef = useRef<HTMLDivElement | null>(null);
  const serviceCatsRef = useRef<HTMLDivElement | null>(null);
  const supportDialogRef = useRef<HTMLDialogElement | null>(null);
  const lastFocusedBeforeDialogRef = useRef<HTMLElement | null>(null);
  const doorTimersRef = useRef<number[]>([]);
  const servicesDialogRef = useRef<HTMLDialogElement | null>(null);
  const doorTriggerRef = useRef<HTMLElement | null>(null);

  // Preserve direct links to homepage sections.
  useEffect(() => {
    const hashId = window.location.hash.replace(/^#/, "").split("/")[0];
    if (SECTION_HASHES.has(hashId)) {
      requestAnimationFrame(() => {
        document.getElementById(hashId)?.scrollIntoView({ behavior: "auto" });
      });
    }
  }, []);

  // Auth-aware link resolution
  const resolvePlatformHref = useCallback(
    (target: string, requiresAuth = true) => {
      const safeTarget = safeReturnTo(target) || "/details";
      if (!requiresAuth || isPublicBrowsingPath(safeTarget.split(/[?#]/)[0])) return safeTarget;
      return isAuthenticated ? safeTarget : loginHref(safeTarget);
    },
    [isAuthenticated],
  );

  const handleAuthAwareNav = useCallback(
    (target: string, requiresAuth: boolean, event: React.MouseEvent<HTMLAnchorElement>) => {
      if (!requiresAuth || isPublicBrowsingPath(target.split(/[?#]/)[0]) || !authLoading) return;
      let hasToken = false;
      try { hasToken = Boolean(localStorage.getItem("token")); } catch {}
      if (hasToken !== isAuthenticated) {
        event.preventDefault();
        const safeTarget = safeReturnTo(target) || "/details";
        router.push(hasToken ? safeTarget : loginHref(safeTarget));
      }
    },
    [authLoading, isAuthenticated, router],
  );

  // Real service catalog from settings + translations
  const realServices = useMemo(() => {
    const base = BASE_SERVICE_IDS.map((id) => ({
      id,
      title: t(`services.${id}`),
      description: t(`services.${id}.description`),
      status: settings.moduleFlags[`services_${id}`],
    }));

    const custom = (settings.customCategories || []).map((cat) => ({
      id: cat.id,
      title: cat.title,
      description: cat.description,
      status:
        cat.status === "soon" || cat.status === "disabled"
          ? cat.status
          : settings.moduleFlags[`services_${cat.id}`],
    }));

    return [...base, ...custom]
      .filter((cat) => cat.status !== "disabled")
      .map((cat) => {
        const href =
          cat.id === "legal"
            ? "/services/legal"
            : `/services/form?type=${encodeURIComponent(cat.id)}`;
        const previewHref = `${href}${href.includes("?") ? "&" : "?"}preview=1`;
        return { ...cat, href, previewHref };
      });
  }, [settings.customCategories, settings.moduleFlags, t]);

  const activeService = realServices[selectedServiceIndex] || realServices[0];

  const clearDoorTimers = useCallback(() => {
    for (const id of doorTimersRef.current) {
      window.clearTimeout(id);
    }
    doorTimersRef.current = [];
  }, []);

  useEffect(() => clearDoorTimers, [clearDoorTimers]);

  const measurePortalGeometry = useCallback(() => {
    const el = doorInnerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const top = Math.max(0, Math.round(rect.top));
    const right = Math.max(0, Math.round(vw - rect.right));
    const bottom = Math.max(0, Math.round(vh - rect.bottom));
    const left = Math.max(0, Math.round(rect.left));
    const archRadius = Math.max(24, Math.round(rect.width / 2));
    const originX = Math.max(5, Math.min(95, ((rect.left + rect.width / 2) / vw) * 100));
    const originY = Math.max(5, Math.min(95, ((rect.top + rect.height / 2) / vh) * 100));

    setPortalGeometry({
      closedClip: `inset(${top}px ${right}px ${bottom}px ${left}px round ${archRadius}px ${archRadius}px 0px 0px)`,
      originX,
      originY,
    });
  }, []);

  const enterServicesDoor = useCallback(
    (trigger?: HTMLElement) => {
      if (portalBusy) return;
      doorTriggerRef.current = trigger ?? document.activeElement as HTMLElement | null;
      clearDoorTimers();
      if (shouldReduceMotion) {
        measurePortalGeometry();
        setIsEnteringDoor(false);
        setDoorOpen(true);
        setIsInsideRoom(true);
        setPortalBusy(true);
        return;
      }

      const surroundRect = doorSurroundRef.current?.getBoundingClientRect();
      const vh = window.innerHeight || 720;
      const needsCenterScroll =
        surroundRect && (surroundRect.top < 12 || surroundRect.bottom > vh - 12);
      if (needsCenterScroll) {
        doorSurroundRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      setPortalBusy(true);
      setDoorOpen(true);

      const enterDelay = 780;

      const tEnter = window.setTimeout(() => {
        measurePortalGeometry();
        setIsEnteringDoor(true);
        setIsInsideRoom(true);
      }, enterDelay);

      doorTimersRef.current = [tEnter];
    },
    [clearDoorTimers, measurePortalGeometry, shouldReduceMotion, portalBusy],
  );

  const exitServicesDoor = useCallback(() => {
    clearDoorTimers();
    if (shouldReduceMotion || !isInsideRoom) {
      setIsEnteringDoor(false);
      setIsInsideRoom(false);
      setDoorOpen(false);
      if (!isInsideRoom) {
        setPortalBusy(false);
      }
      return;
    }

    measurePortalGeometry();
    setIsInsideRoom(false);
    setIsEnteringDoor(false);

    const tCloseDoor = window.setTimeout(() => {
      setDoorOpen(false);
    }, 360);

    doorTimersRef.current = [tCloseDoor];
  }, [clearDoorTimers, measurePortalGeometry, shouldReduceMotion, isInsideRoom]);

  const toggleServicesDoor = useCallback(
    (trigger: HTMLElement) => {
      if (doorOpen || isInsideRoom || isEnteringDoor) {
        exitServicesDoor();
      } else {
        enterServicesDoor(trigger);
      }
    },
    [doorOpen, isInsideRoom, isEnteringDoor, exitServicesDoor, enterServicesDoor],
  );

  useEffect(() => {
    if (!portalBusy) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const cancelOpening = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isInsideRoom) exitServicesDoor();
    };
    window.addEventListener("keydown", cancelOpening);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", cancelOpening);
    };
  }, [portalBusy, isInsideRoom, exitServicesDoor]);

  useEffect(() => {
    if (portalBusy || !doorTriggerRef.current) return;
    const trigger = doorTriggerRef.current;
    const frame = requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [portalBusy]);

  useEffect(() => {
    const dialog = servicesDialogRef.current;
    if (isInsideRoom && dialog && !dialog.open) dialog.showModal();
    if (isInsideRoom) dialog?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [isInsideRoom]);

  // Support dialog controls
  const openSupportDialog = () => {
    lastFocusedBeforeDialogRef.current = document.activeElement as HTMLElement | null;
    const dialog = supportDialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("button, a")?.focus();
    }
  };

  const closeSupportDialog = () => {
    const dialog = supportDialogRef.current;
    if (dialog?.open) {
      dialog.close();
      if (lastFocusedBeforeDialogRef.current?.isConnected) {
        lastFocusedBeforeDialogRef.current.focus();
      }
    }
  };

  const handleFeedbackSubmit = async (feedback: HelpfulRatingFeedback) => {
    await opinionApi.create({
      name: feedback.name || (isAr ? "زائر المنصة" : "Platform Visitor"),
      email: feedback.email || undefined,
      message: [
        `${isAr ? "تقييم التجربة" : "Experience rating"}: ${feedback.rating}/5`,
        feedback.reasons.join("، "),
        feedback.note,
      ].filter(Boolean).join("\n"),
    });
  };

  const primaryEmail = settings.contactEmail || "info@digital-brokerage.com";
  const supportEmail = "support@digitalbrokerage.sa";
  const accountEntryHref = isAuthenticated ? "/details" : "/login";

  return (
    <div className="db-shell" dir={isAr ? "rtl" : "ltr"}>
      <a className="db-skip" href="#main">
        {isAr ? "انتقل إلى المحتوى" : "Skip to content"}
      </a>

        <HomeHeader
          language={isAr ? "ar" : "en"}
          links={[
            { label: isAr ? "الخدمات" : "Services", href: "/services" },
            { label: isAr ? "الأقسام" : "Departments", href: "/department-hub" },
            { label: isAr ? "العروض" : "Offers", href: "/offers" },
            { label: isAr ? "الطلبات" : "Orders", href: "/orders" },
            { label: isAr ? "مقدمو الخدمات" : "Providers", href: "/service-providers" },
            { label: isAr ? "اتصل بنا" : "Contact", href: "#contact" },
          ]}
          accountHref={accountEntryHref}
          accountLabel={isAuthenticated ? (isAr ? "مساحتي" : "My workspace") : (isAr ? "دخول المنصة" : "Sign in")}
          onToggleLanguage={toggleLanguage}
          onSupport={openSupportDialog}
        />

      <main id="main" ref={mainRef} className="db-main" tabIndex={-1}>
        <NocheHero language={isAr ? "ar" : "en"} />

          <div aria-label={isAr ? "الرئيسية" : "Home"}>
            <section id="about" className="db-section db-about">
              <span className="db-eyebrow">{isAr ? "من نحن" : "ABOUT US"}</span>
              <div className="db-about-layout">
                <MarkerText as="h2" className="db-marker-heading" key={`about-${language}`}>
                  {isAr ? <>تقنية تمنحك <Mark>الوضوح والثقة.</Mark></> : <>Technology that brings <Mark>clarity and confidence.</Mark></>}
                </MarkerText>
                <div>
                  <h3>{isAr ? "الوساطة الرقمية السعودية" : "Saudi Digital Brokerage"}</h3>
                  <p>{isAr
                    ? "منصة سعودية لتكنولوجيا العقار تجمع الحلول الرقمية مع متطلبات العمل العقاري في المملكة، لتسهيل الوساطة وإدارة العمليات العقارية."
                    : "A Saudi property technology platform bringing digital tools and local real estate requirements together to support brokerage and property operations."}</p>
                  <p>{isAr
                    ? "نبني بيئة تقنية موثوقة لحماية المعلومات وتنظيم المستندات، لتكون خطوات التعامل العقاري أوضح وأسهل في المتابعة."
                    : "A reliable technical foundation helps protect information, organize documents, and make real estate processes easier to follow."}</p>
                </div>
              </div>

              <div className="db-about-content">
                <div className="db-digital-highlight">
                  <h3>{isAr ? "أدوات لفهم الموقع العقاري" : "Real Estate Intelligence Engine"}</h3>
                  <p>{isAr
                    ? "استكشف المواقع ومرافق الأحياء على خريطة تفاعلية، واطّلع على بيانات المسح والتقارير الفنية المتاحة ضمن الخدمة لفهم محيط العقار قبل خطوتك التالية."
                    : "Explore locations and district facilities on an interactive map. Use the scan results and available technical reports to understand a property’s surroundings before your next step."}</p>
                </div>
                <div className="db-about-intro">
                  <h3>{isAr ? "كل جزء في المنصة يدعم خطوة في رحلتك العقارية." : "Every platform component supports a decision in your real estate journey."}</h3>
                  <p>{isAr
                    ? "أربعة مسارات مترابطة تجمع التفاصيل والطلبات والخدمات التي يحتاجها العملاء والممارسون العقاريون المرخّصون."
                    : "Four connected pillars bring together the information, requests, and services that clients and licensed real estate practitioners need."}</p>
                </div>
                <div className="db-capability-grid">
                  {ABOUT_CAPABILITIES.map((item) => (
                    <article key={item.titleEn}>
                      <h3>{isAr ? item.titleAr : item.titleEn}</h3>
                      <p>{isAr ? item.textAr : item.textEn}</p>
                      <ul>{(isAr ? item.pointsAr : item.pointsEn).map((point) => <li key={point}>{point}</li>)}</ul>
                    </article>
                  ))}
                </div>
                <div className="db-about-objective">
                  <MarkerText as="h3" key={`objective-${language}`}>
                    {isAr ? <>هدفنا أن تكون كل خطوة عقارية <Mark type="underline">واضحة وقابلة للمتابعة والتوثيق.</Mark></> : <>Our objective: make every real estate step <Mark type="underline">transparent, trackable, and documented.</Mark></>}
                  </MarkerText>
                  <p>{isAr
                    ? "يجمع حسابك العروض والطلبات والخدمات ومستنداتها، لتتابع عملك وتتواصل بشأنه ضمن مسار مترابط."
                    : "Bring listings, requests, services, and their documents into a connected workflow, so you can follow progress and keep the conversation in context."}</p>
                </div>
              </div>
            </section>

            <HowItWorks
              isAr={isAr}
              steps={FEATURE_NODES.map((node) => {
                return {
                  id: node.id,
                  num: node.num,
                  title: isAr ? node.titleAr : node.titleEn,
                  short: isAr ? node.shortAr : node.shortEn,
                  description: isAr ? node.descriptionAr : node.descriptionEn,
                };
              })}
            />

            {/* Platform Services Wooden Door */}
            <section className="db-services-section db-section" id="service-door">
              <div className="db-section-heading">
                <div>
                  <span className="db-eyebrow">
                    {isAr ? "02 / خدمات عقارك" : "02 / PROPERTY SERVICES"}
                  </span>
                  <h2>
                    <Link href={resolvePlatformHref("/services")} onClick={(e) => handleAuthAwareNav("/services", true, e)}>
                      {isAr ? "خدمات عقارك، خلف باب واحد." : "One door to your property services."}
                    </Link>
                  </h2>
                </div>
                <p>
                  {isAr
                    ? "اختر الخدمة التي تناسب عقارك، وتعرّف على تفاصيلها ومتطلباتها، ثم ابدأ طلبك وتابع خطواته من حسابك."
                    : "Find the right service for your property, review what it involves, then start your request and follow its progress from your account."}
                </p>
              </div>

              <div className="db-door-layout">
                <motion.div
                  ref={doorSurroundRef}
                  className={`db-door-surround${doorOpen ? " is-open" : ""}${isEnteringDoor ? " is-entering" : ""}`}
                  style={{ transformPerspective: 1100 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : isEnteringDoor
                        ? { scale: 2.25, opacity: 0 }
                        : { scale: 1, opacity: 1 }
                  }
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.64, ease: [0.22, 1, 0.36, 1] }
                  }
                >
                  <span className="db-door-architrave" aria-hidden="true" />
                  <span className="db-door-hinge db-door-hinge-top" aria-hidden="true" />
                  <span className="db-door-hinge db-door-hinge-middle" aria-hidden="true" />
                  <span className="db-door-hinge db-door-hinge-bottom" aria-hidden="true" />
                  <motion.div
                    className="db-door-light-spill"
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : {
                            opacity: doorOpen ? 1 : 0.35,
                            scale: doorOpen ? 1.08 : 0.92,
                          }
                    }
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <div ref={doorInnerRef} className="db-door-inner" aria-hidden={!doorOpen}>
                    <span className="db-door-inner-title">
                      {isAr ? (
                        <>
                          لكل احتياج
                          <br />
                          باب مفتوح.
                        </>
                      ) : (
                        <>
                          For every need
                          <br />
                          an open door.
                        </>
                      )}
                    </span>
                    <ul className="db-door-inner-list">
                      {realServices.slice(0, 5).map((service, idx) => (
                        <li
                          key={service.id}
                          className={idx === selectedServiceIndex ? "is-active" : undefined}
                        >
                          {service.title}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <motion.button
                    type="button"
                    id="door-toggle"
                    disabled={portalBusy}
                    className={`db-wood-door${doorOpen ? " open" : ""}`}
                    aria-expanded={doorOpen || isInsideRoom}
                    aria-controls="services-hall"
                    aria-label={
                      doorOpen || isInsideRoom
                        ? isAr
                          ? "إغلاق باب الخدمات"
                          : "Close services door"
                        : isAr
                          ? "افتح باب الخدمات وادخل للمنصة"
                          : "Open services door and step inside"
                    }
                    animate={
                      { rotateY: doorOpen ? (isAr ? -108 : 108) : 0 }
                    }
                    whileHover={
                      shouldReduceMotion || doorOpen
                        ? undefined
                        : { rotateY: isAr ? -4 : 4 }
                    }
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.992 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.62, delay: doorOpen ? 0.12 : 0, ease: [0.22, 1, 0.36, 1] }
                    }
                    onClick={(event) => toggleServicesDoor(event.currentTarget)}
                  >
                    <span className="db-door-face db-door-front" aria-hidden="true">
                      <span className="db-door-inset db-door-inset-upper" />
                      <span className="db-door-inset db-door-inset-lower" />
                      <span className="db-door-crossrail" />
                      <span className="db-door-peephole" />
                      <span className="db-door-handle">
                        <span className="db-door-rosette" />
                        <motion.span
                          className="db-door-lever"
                          animate={{ rotate: shouldReduceMotion ? 0 : doorOpen ? (isAr ? -24 : 24) : 0 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: "easeOut" }}
                        />
                        <span className="db-door-keyhole" />
                      </span>
                      <span className="db-door-kickplate" />
                    </span>
                    <span className="db-door-face db-door-back" aria-hidden="true" />
                    <span className="db-door-edge" aria-hidden="true" />
                  </motion.button>

                  <span className="db-door-number" aria-hidden="true">
                    DB / 02
                  </span>
                </motion.div>

                <div className="db-door-content">
                  <div id="door-welcome" className="db-door-panel" hidden={doorOpen}>
                    <h3>
                      {isAr ? (
                        <>
                          الخدمة المناسبة.
                          <br />
                          والخطوة التالية أوضح.
                        </>
                      ) : (
                        <>
                          The right service.
                          <br />
                          A clear next step.
                        </>
                      )}
                    </h3>
                    <p>
                      {isAr
                        ? "استكشف فئات الخدمات المتاحة، واختر ما يناسب احتياجك. ستجد تفاصيل الخدمة وخطوة بدء الطلب داخل كل فئة."
                        : "Explore the available categories and choose what you need. Each one explains the service and shows you how to start your request."}
                    </p>
                    <ul className="db-door-service-preview" aria-label={isAr ? "فئات الخدمات المتاحة" : "Available service categories"}>
                      {realServices.map((service) => (
                        <li key={service.id}>
                          <span>{service.title}</span>
                          {service.status === "soon" && <small>{isAr ? "قريبًا" : "Coming soon"}</small>}
                        </li>
                      ))}
                    </ul>
                    <div className="db-door-entry-actions">
                    <button
                      type="button"
                      className="db-text-button"
                      id="open-door"
                      aria-expanded={doorOpen || isInsideRoom}
                      aria-controls="services-hall"
                      onClick={(event) => enterServicesDoor(event.currentTarget)}
                    >
                      {isAr ? "افتح باب الخدمات" : "Open the services door"}
                    </button>
                    </div>
                  </div>

                  <div id="door-categories" className="db-door-panel" hidden={!doorOpen}>
                    <div ref={serviceCatsRef} className="db-service-categories">
                      {realServices.map((service, idx) => (
                        <button
                          key={service.id}
                          type="button"
                          aria-pressed={selectedServiceIndex === idx}
                          onClick={() => setSelectedServiceIndex(idx)}
                        >
                          <span>{service.title}</span>
                          {service.status === "soon" && !isAdmin ? (
                            <span className="db-soon-pill">
                              {isAr ? "قريبًا" : "Soon"}
                            </span>
                          ) : (
                            <span aria-hidden="true">↖</span>
                          )}
                        </button>
                      ))}
                    </div>

                    {activeService && (
                      <div className="db-service-description" aria-live="polite">
                        <h3>{activeService.title}</h3>
                        <p>{activeService.description}</p>
                        {activeService.status === "soon" && !isAdmin ? (
                          <span className="db-soon-pill">
                            {isAr ? "هذه الخدمة ستتوفر قريبًا" : "Coming soon"}
                          </span>
                        ) : (
                          <Link
                            className="db-primary"
                            href={
                              resolvePlatformHref(activeService.status === "soon"
                                ? activeService.previewHref
                                : activeService.href)
                            }
                            onClick={(e) => handleAuthAwareNav(activeService.status === "soon" ? activeService.previewHref : activeService.href, true, e)}
                          >
                            <span>
                              {activeService.status === "soon"
                                ? t("services.adminPreview")
                                : activeService.id === "legal"
                                  ? isAr
                                    ? "اختر التخصص القانوني"
                                    : "Choose legal specialty"
                                  : isAr
                                    ? "ابدأ طلب الخدمة"
                                    : "Start service request"}
                            </span>
                            <span aria-hidden="true">↖</span>
                          </Link>
                        )}
                      </div>
                    )}

                    <p className="db-fine">
                      {isAr
                        ? "تختلف متطلبات الخدمة وتوافرها بحسب القسم. يمكنك أيضًا استعراض جميع الخدمات من صفحة الخدمات."
                        : "Service availability and requirements vary by category."}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Immersive Walkthrough Interior Stage ("كني دخلت صدق") */}
            <AnimatePresence onExitComplete={() => {
              setPortalBusy(false);
            }}>
              {isInsideRoom && (
                <motion.dialog
                  ref={servicesDialogRef}
                  id="services-hall"
                  onCancel={(event) => { event.preventDefault(); exitServicesDoor(); }}
                  key="inside-portal-overlay"
                  className="db-inside-portal-overlay is-active"
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-label={isAr ? "بهو الخدمات العقارية الداخلي" : "Interior Services Hall"}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : {
                          clipPath: portalGeometry.closedClip,
                          opacity: 0.9,
                        }
                  }
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : {
                          clipPath: "inset(0px 0px 0px 0px round 0px 0px 0px 0px)",
                          opacity: 1,
                        }
                  }
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : {
                          clipPath: portalGeometry.closedClip,
                          opacity: [1, 1, 0],
                          transition: {
                            clipPath: { duration: 0.62, ease: [0.22, 1, 0.36, 1] },
                            opacity: { duration: 0.62, times: [0, 0.62, 1], ease: "easeIn" },
                          },
                        }
                  }
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          clipPath: { duration: 0.78, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: 0.24, ease: "easeOut" },
                        }
                  }
                >
                  <motion.div
                    className="db-inside-backdrop-image"
                    aria-hidden="true"
                    style={{
                      transformOrigin: `${portalGeometry.originX}% ${portalGeometry.originY}%`,
                    }}
                    initial={shouldReduceMotion ? undefined : { scale: 1.2 }}
                    animate={shouldReduceMotion ? undefined : { scale: 1.02 }}
                    exit={shouldReduceMotion ? undefined : { scale: 1.18 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.86, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                  <motion.div
                    className="db-inside-ambient-glow"
                    aria-hidden="true"
                    initial={shouldReduceMotion ? undefined : { opacity: 0 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.55 }}
                  />

                  <motion.header
                    className="db-inside-topbar"
                    initial={shouldReduceMotion ? undefined : { opacity: 0, y: -14 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: 0, y: -10, transition: { duration: 0.16 } }
                    }
                    transition={{ duration: 0.45, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <button
                      type="button"
                      className="db-inside-exit-button"
                      onClick={exitServicesDoor}
                      aria-label={isAr ? "الرجوع للخارج وإغلاق الباب" : "Step outside and close door"}
                    >
                      <span>{isAr ? "الرجوع للخارج" : "Step Outside"}</span>
                      <span className="db-exit-icon" aria-hidden="true">
                        {isAr ? "↩" : "↪"}
                      </span>
                    </button>
                  </motion.header>

                  <motion.div
                    className="db-inside-content"
                    initial={shouldReduceMotion ? undefined : { opacity: 0, y: 18 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: 0, y: 10, transition: { duration: 0.16 } }
                    }
                    transition={{ duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="db-inside-header">
                      <span className="db-inside-welcome-tag">
                        {isAr ? "استكشف الخدمات من الداخل" : "Explore Services From Within"}
                      </span>
                      <h2>
                        {isAr ? (
                          <>
                            اختر الخدمة المناسبة لعقارك.
                          </>
                        ) : (
                          <>
                            Find the right service for your property.
                          </>
                        )}
                      </h2>
                      <p>
                        {isAr
                          ? "استكشف فئات الخدمات، واختر ما يناسب احتياجك لتتعرّف على تفاصيله."
                          : "Explore the service categories and choose one to learn how it supports your property needs."}
                      </p>
                    </div>

                    <div className="db-inside-services-grid">
                      <div
                        className="db-inside-tabs"
                        role="group"
                        aria-label={isAr ? "فئات الخدمات" : "Service categories"}
                      >
                        {realServices.map((service, idx) => (
                          <motion.button
                            key={service.id}
                            type="button"
                            aria-pressed={selectedServiceIndex === idx}
                            className={`db-inside-tab-item${selectedServiceIndex === idx ? " is-active" : ""}`}
                            initial={
                              shouldReduceMotion
                                ? undefined
                                : { opacity: 0, x: isAr ? 16 : -16 }
                            }
                            animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
                            transition={{
                              duration: 0.38,
                              delay: 0.22 + idx * 0.04,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            onClick={() => setSelectedServiceIndex(idx)}
                          >
                            <span className="db-tab-num">0{idx + 1}</span>
                            <span className="db-tab-title">{service.title}</span>
                            {service.status === "soon" && !isAdmin ? (
                              <span className="db-soon-pill">{isAr ? "قريبًا" : "Soon"}</span>
                            ) : (
                              <span className="db-tab-arrow" aria-hidden="true">↖</span>
                            )}
                          </motion.button>
                        ))}
                      </div>

                      <AnimatePresence mode="wait">
                        {activeService && (
                          <motion.div
                            key={activeService.id}
                            className="db-inside-detail-card"
                            aria-live="polite"
                            initial={shouldReduceMotion ? undefined : { opacity: 0, y: 12 }}
                            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          >
                            <div className="db-inside-card-header">
                              <span className="db-detail-kicker">
                                {isAr ? "تفاصيل الخدمة المختارة" : "Selected Service Details"}
                              </span>
                              <h3>{activeService.title}</h3>
                            </div>
                            <p className="db-inside-card-desc">{activeService.description}</p>

                            <div className="db-inside-card-actions">
                              {activeService.status === "soon" && !isAdmin ? (
                                <span className="db-soon-pill">
                                  {isAr ? "هذه الخدمة ستتوفر قريبًا" : "Coming soon"}
                                </span>
                              ) : null}

                              <button
                                type="button"
                                className="db-inside-secondary-btn"
                                onClick={exitServicesDoor}
                              >
                                {isAr ? "الرجوع للخارج ↩" : "Return outside ↩"}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                </motion.dialog>
              )}
            </AnimatePresence>

            {/* What the Platform Offers (03) */}
            <section id="platform-offer" className="db-section db-offer">
              <div className="db-section-heading">
                <div>
                  <span className="db-eyebrow">
                    {isAr ? "03 / ماذا تقدم المنصة" : "03 / WHAT THE PLATFORM OFFERS"}
                  </span>
                  <h2>
                    {isAr ? (
                      <>
                        ماذا تقدم
                        <br />
                        <em>المنصة.</em>
                      </>
                    ) : (
                      <>
                        What the
                        <br />
                        <em>platform offers.</em>
                      </>
                    )}
                  </h2>
                </div>
                <p>
                  {isAr
                    ? "منظومة متكاملة تجمع الإدارة الداخلية، والخريطة التفاعلية، والخدمات العقارية، واستقلالية العروض والطلبات."
                    : "An integrated ecosystem uniting internal management, interactive mapping, real estate services, and independent offers and requests."}
                </p>
              </div>

              <PlatformOfferShowcase items={PLATFORM_OFFERS} />
            </section>

            {/* Real Feedback Form (opinionApi) */}
            <section id="feedback" className="db-section db-feedback">
              <div>
                <span className="db-eyebrow">
                  {isAr ? "04 / نصغي لك" : "04 / WE LISTEN"}
                </span>
                <h2>
                  {isAr ? (
                    <>
                      رأيك يصنع
                      <br />
                      <em>الفرق.</em>
                    </>
                  ) : (
                    <>
                      Your feedback
                      <br />
                      makes a <em>difference.</em>
                    </>
                  )}
                </h2>
                <p>
                  {isAr
                    ? "شاركنا ملاحظتك عن التجربة؛ تصل رسالتك مباشرة إلى فريق الوساطة الرقمية."
                    : "Share your thoughts about the experience directly with the Digital Brokerage team."}
                </p>
              </div>

              <HelpfulRating
                key={language}
                language={isAr ? "ar" : "en"}
                question={isAr ? "كيف كانت تجربتك مع المنصة؟" : "How was your platform experience?"}
                onSubmit={handleFeedbackSubmit}
                className="db-helpful-rating"
              />
            </section>

            {/* Homepage Footer */}
            <Footer />
          </div>
      </main>

      {/* Customer Service Dialog */}
      <dialog
        ref={supportDialogRef}
        id="support-dialog"
        className="db-dialog"
        onClick={(e) => {
          if (e.target === supportDialogRef.current) {
            closeSupportDialog();
          }
        }}
      >
        <button
          type="button"
          className="db-dialog-close db-square"
          onClick={closeSupportDialog}
          aria-label={isAr ? "إغلاق" : "Close"}
        >
          ×
        </button>
        <span className="db-eyebrow">{isAr ? "نحن على تواصل" : "We are here to help"}</span>
        <h2>{isAr ? "كيف يمكننا مساعدتك؟" : "How can we help?"}</h2>
        <p>
          {isAr
            ? "للتواصل مع فريق الوساطة الرقمية:"
            : "Reach out to the Digital Brokerage team:"}
        </p>
        <a href={`mailto:${primaryEmail}`} dir="ltr">
          {primaryEmail}
        </a>
        {supportEmail !== primaryEmail && (
          <a href={`mailto:${supportEmail}`} dir="ltr">
            {supportEmail}
          </a>
        )}
        {settings.contactPhone && (
          <a href={`tel:${settings.contactPhone}`} dir="ltr">
            {settings.contactPhone}
          </a>
        )}
        <a
          href="https://x.com/DB_Aqar"
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
        >
          @DB_Aqar ↗
        </a>
        <div style={{ marginTop: 24 }}>
          <Link
            href="/customerservice"
            className="db-primary"
            onClick={closeSupportDialog}
          >
            <span>{isAr ? "فتح مركز خدمة العملاء" : "Open Customer Service"}</span>
            <span aria-hidden="true">↖</span>
          </Link>
        </div>
      </dialog>
    </div>
  );
}
