"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Clock,
  AlertCircle,
  CheckCircle2,
  FileText,
  Briefcase,
  UploadCloud,
  FileCheck,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import api from "@/lib/api";
import {
  formatLicenseDate,
  licenseDatesError,
  providerLicenseExpired,
} from "@/lib/provider-license-dates";
import { loginHref } from "@/lib/auth-navigation";
import {
  providerApi,
  providerDestinationLabel,
  providerError,
  deliveryLabel,
  type DeliveryMode,
  type ProviderDestination,
  type ProviderProfile,
  type ProviderOpportunity,
  type ProviderSpecialization,
  type ProviderRegistrationField,
  type ServiceGrant,
} from "@/lib/providers";
import ServiceCategoryBrowser from "@/components/providers/ServiceCategoryBrowser";
import ServiceGrantPicker from "@/components/providers/ServiceGrantPicker";
import ProviderStatusBanner from "@/components/providers/ProviderStatusBanner";
import ProviderOpportunityCard from "@/components/providers/ProviderOpportunityCard";
import ProviderOfferDialog from "@/components/providers/ProviderOfferDialog";
import {
  categoriesFromServiceGrants,
  filterGeneralServiceGrants,
  normalizeServiceGrants,
  type ServiceSelection,
} from "@/lib/service-navigation";
import {
  calculateMaxOffer,
  calculateMinOffer,
  hasDepartmentProviderAccess,
  hasGeneralProviderAccess,
  matchesFieldCategories,
  matchesSpecialization,
  OFFER_NOTE_MAX_LENGTH,
  OFFER_NOTE_MIN_LENGTH,
  resolveEffectiveActivationState,
  resolveEffectiveDestination,
  validateOfferSubmission,
  validateUploadFile,
  getTrackingNavigationContract,
} from "@/lib/redesign-chat02-provider-helpers";
import NafathVerification from "@/components/profile/NafathVerification";
import styles from "./provider-registration.module.css";

const INVITE_STORAGE_KEY = "providerInvitationToken";
type InviteState = "idle" | "checking" | "valid" | "invalid" | "public";

export default function ProviderPage() {
  const { user, isLoading, isAuthenticated, updateUser } = useAuth();
  const router = useRouter();
  const { language } = useLanguage();
  const ar = language === "ar";

  const arRef = useRef(ar);
  arRef.current = ar;

  const mountedRef = useRef(true);
  const loadRevision = useRef(0);
  const hasHydratedFormRef = useRef(false);
  const dirtyFieldsRef = useRef<Set<string>>(new Set());

  // Server state
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submittingApply, setSubmittingApply] = useState(false);
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [error, setError] = useState("");
  const [offerError, setOfferError] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [inviteState, setInviteState] = useState<InviteState>("idle");
  const [inviteExpiresAt, setInviteExpiresAt] = useState<string | null>(null);
  const [inviteDestination, setInviteDestination] =
    useState<ProviderDestination | null>(null);
  const [inviteError, setInviteError] = useState("");

  // Metadata catalogs
  const [registrationFields, setRegistrationFields] = useState<
    ProviderRegistrationField[]
  >([]);
  const [specializations, setSpecializations] = useState<
    ProviderSpecialization[]
  >([]);

  // Registration Form State
  const [destination, setDestination] =
    useState<ProviderDestination>("services");
  const [kind, setKind] = useState<"general" | "notary">("general");
  const [city, setCity] = useState("");
  const [requestedServices, setRequestedServices] = useState<ServiceGrant[]>(
    [],
  );
  const [deliveryModes, setDeliveryModes] = useState<DeliveryMode[]>([]);
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseDocument, setLicenseDocument] = useState("");
  const [licenseIssueDate, setLicenseIssueDate] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [specializationId, setSpecializationId] = useState("");
  const [registrationAnswers, setRegistrationAnswers] = useState<
    Record<string, string>
  >({});

  // Opportunities & Marketplace State
  const [page, setPage] = useState(1);
  const [displayedPage, setDisplayedPage] = useState(1);
  const [opportunitiesLoading, setOpportunitiesLoading] = useState(false);
  const [opportunityError, setOpportunityError] = useState("");
  const [serviceSelection, setServiceSelection] = useState<ServiceSelection>(
    {},
  );
  const [total, setTotal] = useState(0);
  const [opportunities, setOpportunities] = useState<ProviderOpportunity[]>([]);
  const [selected, setSelected] = useState<ProviderOpportunity | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<DeliveryMode>("online");
  const [offerNote, setOfferNote] = useState("");

  const activationState = resolveEffectiveActivationState(profile);
  const isEffectivelyActive = activationState === "active" && profile?.status === "approved" && !profile.archivedAt;
  const showGeneralOpportunities =
    isEffectivelyActive && hasGeneralProviderAccess(profile);
  const licenseBlocked =
    !!profile &&
    (!!licenseDatesError(profile, ar) || providerLicenseExpired(profile));

  const selectedCategoriesForFields =
    destination === "services"
      ? categoriesFromServiceGrants(requestedServices)
      : [destination];

  const markDirty = (fieldName: string) => {
    dirtyFieldsRef.current.add(fieldName);
  };

  const load = useCallback(
    async (targetPage = page) => {
      const revision = ++loadRevision.current;
      if (!hasHydratedFormRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError("");

      try {
        const [profileResult, typeResult, fieldResult] = await Promise.all([
          providerApi.mine(),
          providerApi.specializations(),
          providerApi.registrationFields(),
        ]);

        if (revision !== loadRevision.current || !mountedRef.current) return;

        const next = profileResult.data || null;
        setProfile(next);
        setProfileReady(true);
        setSpecializations(typeResult.data || []);
        setRegistrationFields(fieldResult.data || []);

        if (!hasHydratedFormRef.current) {
          hasHydratedFormRef.current = true;
          if (next) {
            const effectiveDest = resolveEffectiveDestination(next) || "services";
            if (!dirtyFieldsRef.current.has("destination")) {
              setDestination(effectiveDest);
            }
            if (!dirtyFieldsRef.current.has("kind")) {
              setKind(next.kind || "general");
            }
            if (!dirtyFieldsRef.current.has("specializationId")) {
              setSpecializationId(next.specializationId || "");
            }
            if (!dirtyFieldsRef.current.has("registrationAnswers")) {
              setRegistrationAnswers(next.registrationAnswers || {});
            }
            if (!dirtyFieldsRef.current.has("city")) setCity(next.city || "");
            if (!dirtyFieldsRef.current.has("requestedServices")) {
              setRequestedServices(
                filterGeneralServiceGrants(next.requestedServices || []),
              );
            }
            if (!dirtyFieldsRef.current.has("deliveryModes")) {
              setDeliveryModes(next.deliveryModes || []);
            }
            if (!dirtyFieldsRef.current.has("licenseNumber")) {
              setLicenseNumber(next.licenseNumber || "");
            }
            if (!dirtyFieldsRef.current.has("licenseDocument")) {
              setLicenseDocument(next.licenseDocument || "");
            }
            if (!dirtyFieldsRef.current.has("licenseIssueDate")) {
              setLicenseIssueDate(next.licenseIssueDate || "");
            }
            if (!dirtyFieldsRef.current.has("licenseExpiryDate")) {
              setLicenseExpiryDate(next.licenseExpiryDate || "");
            }
            if (!dirtyFieldsRef.current.has("notes")) {
              setNotes(next.notes || "");
            }
          }
        }

        const nextActivation = resolveEffectiveActivationState(next);
        const canLoadGeneral =
          !!next &&
          nextActivation === "active" &&
          hasGeneralProviderAccess(next) &&
          !licenseDatesError(next) &&
          !providerLicenseExpired(next);

        if (canLoadGeneral) {
          setOpportunitiesLoading(true);
          setOpportunityError("");
          try {
            const oppResult = await providerApi.opportunities(targetPage, {
              category: serviceSelection.branch || serviceSelection.category,
              service: serviceSelection.service,
              scope: "services",
            });
            if (revision !== loadRevision.current || !mountedRef.current) return;
            setOpportunities(oppResult.data?.items || []);
            setTotal(oppResult.data?.total || 0);
            setDisplayedPage(targetPage);
          } catch (oppErr) {
            if (revision !== loadRevision.current || !mountedRef.current) return;
            setOpportunityError(
              providerError(
                oppErr,
                arRef.current
                  ? "تعذر تحميل الفرص المتاحة للصفحة المطلوبة"
                  : "Could not load available opportunities for requested page",
              ),
            );
          } finally {
            if (revision === loadRevision.current && mountedRef.current) {
              setOpportunitiesLoading(false);
            }
          }
        } else {
          setOpportunities([]);
          setTotal(0);
          setDisplayedPage(1);
        }
      } catch (err) {
        if (revision !== loadRevision.current || !mountedRef.current) return;
        setError(
          providerError(
            err,
            arRef.current
              ? "تعذر تحميل بيانات المزود"
              : "Could not load provider data",
          ),
        );
      } finally {
        if (revision === loadRevision.current && mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, serviceSelection],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const requested = query.get("destination");
    if (requested === "marketing" || requested === "legal" || requested === "services") {
      setDestination(requested);
    }
    const queryInvite = query.get("invite")?.trim() || "";
    if (queryInvite) {
      try {
        sessionStorage.setItem(INVITE_STORAGE_KEY, queryInvite);
      } catch {
        // Storage may be unavailable; keep in state.
      }
      setInviteToken(queryInvite);
      return;
    }
    if (requested) {
      try { sessionStorage.removeItem(INVITE_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
      return;
    }
    try {
      const storedInvite =
        sessionStorage.getItem(INVITE_STORAGE_KEY)?.trim() || "";
      if (storedInvite) setInviteToken(storedInvite);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const currentInvite =
        new URLSearchParams(window.location.search).get("invite")?.trim() ||
        inviteToken ||
        (() => {
          try {
            return sessionStorage.getItem(INVITE_STORAGE_KEY)?.trim() || "";
          } catch {
            return "";
          }
        })();
      try {
        if (currentInvite) {
          sessionStorage.setItem(INVITE_STORAGE_KEY, currentInvite);
        }
      } catch {
        // Ignore storage errors.
      }
      const query = new URLSearchParams(window.location.search);
      if (currentInvite) query.set("invite", currentInvite);
      router.replace(loginHref("/service-providers" + (query.size ? "?" + query : "")));
    } else if (isAuthenticated) {
      void load();
    }
  }, [isLoading, isAuthenticated, router, load, inviteToken]);

  useEffect(() => {
    if (!isAuthenticated || !profileReady) return;
    if (profile) {
      setInviteError("");
      const state = resolveEffectiveActivationState(profile);
      if (state === "active") {
        try {
          sessionStorage.removeItem(INVITE_STORAGE_KEY);
          sessionStorage.removeItem("providerRegistrationReturn");
        } catch {
          // Ignore storage errors.
        }
      } else if (
        (state === "pending_review" || state === "identity_required") &&
        !profile.identityVerified &&
        !user?.nafathVerifiedAt
      ) {
        try {
          sessionStorage.setItem("providerRegistrationReturn", "1");
        } catch {
          // Ignore storage errors.
        }
      }
      return;
    }

    if (!inviteToken) {
      setInviteState("public");
      setInviteExpiresAt(null);
      setInviteDestination(null);
      setInviteError("");
      return;
    }

    let cancelled = false;
    setInviteState("checking");
    setInviteError("");
    providerApi
      .validateInvitation(inviteToken)
      .then((res) => {
        if (cancelled) return;
        if (res.data?.valid) {
          setInviteState("valid");
          setInviteExpiresAt(res.data.expiresAt || null);
          const invitedDest = res.data.destination || "services";
          setInviteDestination(invitedDest);
          setInviteError("");

          // Hydrate initial values from valid invitation (respecting dirty fields)
          if (!dirtyFieldsRef.current.has("destination")) {
            setDestination(invitedDest);
          }
          if (!dirtyFieldsRef.current.has("kind") && invitedDest !== "legal") {
            setKind("general");
          }
          if (!dirtyFieldsRef.current.has("requestedServices")) {
            if (invitedDest === "services") {
              setRequestedServices(
                filterGeneralServiceGrants(res.data.requestedServices || []),
              );
            } else {
              setRequestedServices([]);
            }
          }
        } else {
          setInviteState("invalid");
          setInviteExpiresAt(null);
          setInviteDestination(null);
          setInviteError(
            ar
              ? "رابط الدعوة غير صالح أو منتهي الصلاحية. يمكنك طلب دعوة جديدة أو بدء التقديم العام بدون دعوة."
              : "The invitation link is invalid or expired. Request a new invitation or start a public application.",
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setInviteState("invalid");
        setInviteExpiresAt(null);
        setInviteDestination(null);
        setInviteError(
          providerError(
            err,
            ar
              ? "رابط الدعوة غير صالح أو منتهي الصلاحية. يمكنك بدء التقديم العام بدون دعوة."
              : "The invitation link is invalid or expired. You can start a public application instead.",
          ),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticated,
    profileReady,
    profile,
    inviteToken,
    ar,
    user?.nafathVerifiedAt,
  ]);

  const startPublicApplication = () => {
    try {
      sessionStorage.removeItem(INVITE_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("invite");
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search ? url.search : ""}`,
      );
    }
    setInviteToken("");
    setInviteState("public");
    setInviteExpiresAt(null);
    setInviteDestination(null);
    setInviteError("");
    if (!dirtyFieldsRef.current.has("destination")) {
      setDestination("services");
    }
    if (!dirtyFieldsRef.current.has("requestedServices")) {
      setRequestedServices([]);
    }
  };

  const apply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || submittingApply) return;

    if (!profile && (inviteState === "checking" || inviteState === "idle")) return;
    if (!profile && inviteState === "invalid") {
      setError(
        ar
          ? "رابط الدعوة غير صالح. اختر «التقديم بدون دعوة» للمتابعة كمتقدم عام."
          : "Invalid invitation link. Choose 'Apply without an invitation' to continue as a public applicant.",
      );
      return;
    }

    if (!city.trim() || !deliveryModes.length) {
      setError(ar ? "أدخل المدينة واختر طريقة تقديم الخدمة." : "Enter a city and select a delivery mode.");
      return;
    }
    if (destination === "services" && requestedServices.length === 0) {
      setError(
        ar
          ? "يرجى اختيار خدمة واحدة على الأقل ضمن الخدمات العامة."
          : "Please select at least one general service.",
      );
      return;
    }

    const effectiveKind = destination === "legal" ? kind : "general";

    if (effectiveKind === "notary" && (!licenseNumber.trim() || !licenseDocument)) {
      setError(
        ar
          ? "رقم ترخيص التوثيق ومستند الترخيص مطلوبان للموثق المعتمد."
          : "Notary license number and document are required.",
      );
      return;
    }

    const dateError = licenseDatesError(
      {
        licenseIssueDate: licenseIssueDate || undefined,
        licenseExpiryDate: licenseExpiryDate || undefined,
      },
      ar,
    );
    if (dateError) {
      setError(dateError);
      return;
    }

    setSubmittingApply(true);
    setBusy(true);
    setError("");

    const cleanServices =
      destination === "services"
        ? filterGeneralServiceGrants(normalizeServiceGrants(requestedServices))
        : [];
    const derivedCategories =
      destination === "services"
        ? categoriesFromServiceGrants(cleanServices)
        : [];

    try {
      const res = await providerApi.apply({
        invitationToken:
          !profile && inviteState === "valid" && inviteToken
            ? inviteToken
            : undefined,
        destination,
        kind: effectiveKind,
        registrationAnswers,
        specializationId: specializationId || undefined,
        city: city.trim(),
        requestedCategories: derivedCategories,
        requestedServices: cleanServices,
        deliveryModes,
        licenseNumber: licenseNumber.trim() || undefined,
        licenseDocument: licenseDocument || undefined,
        licenseIssueDate: licenseIssueDate || undefined,
        licenseExpiryDate: licenseExpiryDate || undefined,
        notes: notes.trim() || undefined,
      });

      if (!mountedRef.current) return;
      dirtyFieldsRef.current.clear();
      try {
        sessionStorage.removeItem(INVITE_STORAGE_KEY);
        if (!user?.nafathVerifiedAt) {
          sessionStorage.setItem("providerRegistrationReturn", "1");
        }
      } catch {
        // Ignore storage errors.
      }
      setInviteToken("");
      setProfile(res.data);
      await load();
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        providerError(
          err,
          ar
            ? "تعذر حفظ بيانات التسجيل"
            : "Could not save registration application",
        ),
      );
    } finally {
      if (mountedRef.current) {
        setSubmittingApply(false);
        setBusy(false);
      }
    }
  };

  const upload = async (file?: File) => {
    if (!file || busy) return;
    const validation = validateUploadFile(file);
    if (!validation.valid) {
      if (validation.errorKey === "file_too_large") {
        setError(
          ar
            ? "حجم الملف يتجاوز الحد المسموح به (5 ميجابايت)."
            : "File size exceeds 5 MB limit.",
        );
      } else {
        setError(
          ar
            ? "ارفع صورة أو PDF بحد أقصى 5 ميجابايت."
            : "Upload an image or PDF up to 5 MB.",
        );
      }
      return;
    }

    setBusy(true);
    setError("");

    try {
      const data = new FormData();
      data.append("file", file);
      const result = await api.post("/user/upload", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (!mountedRef.current) return;
      const uploadedUrl = result.data.data?.url || result.data.url;
      if (uploadedUrl) {
        setLicenseDocument(uploadedUrl);
        markDirty("licenseDocument");
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        providerError(
          err,
          ar
            ? "تعذر رفع المستند المرفق"
            : "Could not upload attached document",
        ),
      );
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const submitOffer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || busy || submittingOffer) return;

    const numericAmount = Number(amount);
    const minAllowed = calculateMinOffer(profile);
    const maxAllowed = calculateMaxOffer(profile);
    const validation = validateOfferSubmission(
      numericAmount,
      mode,
      profile,
      selected,
      offerNote,
    );

    if (!validation.valid) {
      if (validation.errorKey === "below_min") {
        setOfferError(
          ar
            ? `قيمة العرض أقل من الحد الأدنى المسموح (${minAllowed} ر.س)`
            : `Offer amount is below minimum allowed (${minAllowed} SAR)`,
        );
      } else if (validation.errorKey === "above_max") {
        setOfferError(
          ar
            ? `قيمة العرض تتجاوز الحد الأقصى المسموح (${maxAllowed} ر.س)`
            : `Offer amount exceeds maximum allowed (${maxAllowed} SAR)`,
        );
      } else if (validation.errorKey === "invalid_delivery_mode") {
        setOfferError(
          ar
            ? "طريقة تقديم الخدمة المحددة غير مسموحة لهذه الفرصة"
            : "Selected delivery mode is not permitted for this opportunity",
        );
      } else if (validation.errorKey === "note_too_short") {
        setOfferError(
          ar
            ? `يرجى كتابة وصف واضح لطريقة العمل (${OFFER_NOTE_MIN_LENGTH} أحرف على الأقل)`
            : `Please enter a work approach description (at least ${OFFER_NOTE_MIN_LENGTH} characters)`,
        );
      } else if (validation.errorKey === "note_too_long") {
        setOfferError(
          ar
            ? `وصف طريقة العمل يتجاوز الحد الأقصى (${OFFER_NOTE_MAX_LENGTH} حرف)`
            : `Work description exceeds maximum length (${OFFER_NOTE_MAX_LENGTH} characters)`,
        );
      } else {
        setOfferError(
          ar
            ? "يرجى تحديد مبلغ صالح للعرض"
            : "Please enter a valid offer amount",
        );
      }
      return;
    }

    setSubmittingOffer(true);
    setBusy(true);
    setOfferError("");

    try {
      await providerApi.offer(selected.id, {
        amount: numericAmount,
        deliveryMode: mode,
        note: offerNote.trim(),
      });

      if (!mountedRef.current) return;
      setSelected(null);
      setAmount("");
      setOfferNote("");
      await load(page);
    } catch (err) {
      if (!mountedRef.current) return;
      setOfferError(
        providerError(
          err,
          ar
            ? "تعذر إرسال العرض للإدارة"
            : "Could not submit offer to administration",
        ),
      );
    } finally {
      if (mountedRef.current) {
        setSubmittingOffer(false);
        setBusy(false);
      }
    }
  };

  if (isLoading || !isAuthenticated || !user) {
    return (
      <main className={styles.pageContainer} dir={ar ? "rtl" : "ltr"}>
        <div className={styles.innerWrap}>
          <div
            role="status"
            className={`${styles.alertBox} ${styles.alertBoxPending}`}
          >
            <Clock className="size-5 shrink-0 animate-pulse" />
            <span>
              {ar
                ? "جارٍ التحقق من الصلاحيات والتحميل…"
                : "Checking access and loading…"}
            </span>
          </div>
        </div>
      </main>
    );
  }

  const trackingContract = getTrackingNavigationContract();
  const isIdentityVerified = Boolean(
    profile?.identityVerified || user.nafathVerifiedAt,
  );
  const canEditApplication = !profile || activationState === "pending_review";
  const showNafathBlock =
    !!profile &&
    activationState !== "rejected" &&
    activationState !== "suspended" &&
    activationState !== "active" &&
    (activationState === "identity_required" || !isIdentityVerified);

  const effectiveCommissionDisplay = (() => {
    if (!profile) return null;
    if (
      typeof profile.effectiveCommissionPercent === "number" &&
      Number.isFinite(profile.effectiveCommissionPercent)
    ) {
      return `${profile.effectiveCommissionPercent}%`;
    }
    if (profile.agreementType === "fixed") {
      return `${profile.agreementValue ?? 0} ${ar ? "ريال" : "SAR"}`;
    }
    return `${profile.agreementValue ?? 0}%`;
  })();

  const hasMarketingDept =
    isEffectivelyActive && !licenseBlocked && hasDepartmentProviderAccess(profile, "marketing");
  const hasLegalDept =
    isEffectivelyActive && !licenseBlocked && hasDepartmentProviderAccess(profile, "legal");

  return (
    <main className={styles.pageContainer} dir={ar ? "rtl" : "ltr"}>
      <div className={styles.innerWrap}>
        {/* Top Navigation Bar */}
        <header className={styles.topNav}>
          <Link href="/details" className={styles.backBtn}>
            {ar ? (
              <ArrowRight className="size-4" />
            ) : (
              <ArrowLeft className="size-4" />
            )}
            <span>
              {ar ? "العودة إلى صفحة العميل" : "Back to customer page"}
            </span>
          </Link>
          {refreshing && (
            <div
              role="status"
              className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
            >
              <RefreshCw className="size-3.5 animate-spin text-[var(--pr-gold)]" />
              <span>
                {ar ? "جارٍ التحديث في الخلفية…" : "Refreshing in background…"}
              </span>
            </div>
          )}
        </header>

        {/* Distinct Request Tracking Notice */}
        <nav
          aria-label={ar ? "روابط المتابعة" : "Tracking links"}
          className={styles.trackingCallout}
        >
          <p className={styles.trackingCalloutText}>
            <strong>{ar ? "تنبيه تنظيمي:" : "Organizational notice:"} </strong>
            {ar
              ? trackingContract.explanationAr
              : trackingContract.explanationEn}
          </p>
          <div className={styles.trackingCalloutActions}>
            <Link
              href={trackingContract.clientRequestsHref}
              className={styles.trackingLink}
            >
              <FileText className="size-4 shrink-0" />
              <span>
                {ar
                  ? trackingContract.clientRequestsLabelAr
                  : trackingContract.clientRequestsLabelEn}
              </span>
            </Link>
            <Link
              href={trackingContract.providerRequestsHref}
              className={styles.trackingLink}
            >
              <Briefcase className="size-4 shrink-0" />
              <span>
                {ar
                  ? trackingContract.providerRequestsLabelAr
                  : trackingContract.providerRequestsLabelEn}
              </span>
            </Link>
          </div>
        </nav>

        {/* Hero Header */}
        <section className={styles.heroHeader}>
          <span className={styles.heroEyebrow}>
            <ShieldCheck className="size-3.5" />
            {ar ? "منصة مزودي الخدمات العقارية" : "Licensed Provider Portal"}
          </span>
          <h1 className={styles.heroTitle}>
            {ar
              ? "بوابة اعتماد المزودين والفرص"
              : "Provider Onboarding & Opportunities"}
          </h1>
          <p className={styles.heroSubtitle}>
            {ar
              ? "قدّم طلب الانضمام كمزود خدمات عامة أو ضمن إدارتي التسويق والقانونية. يكتمل التفعيل بعد مراجعة الإدارة وتوثيق نفاذ وسداد أي رسوم تفعيل مقررة."
              : "Apply as a general service provider or within Marketing or Legal departments. Activation requires admin review, Nafath identity verification, and payment of any applicable activation fee."}
          </p>
        </section>

        {/* 4-Stage Progression & Current Status Banner */}
        <ProviderStatusBanner
          profile={profile}
          nafathVerifiedAt={user.nafathVerifiedAt}
          ar={ar}
          onRefresh={() => void load(page)}
        />

        {/* Global Error Feedback */}
        {error && (
          <div
            role="alert"
            className={`${styles.alertBox} ${styles.alertBoxDanger}`}
          >
            <AlertCircle className="size-5 shrink-0" />
            <div className="flex-1">
              <p className="font-semibold">
                {ar ? "حدث خطأ أثناء المعالجة:" : "An error occurred:"}
              </p>
              <p className="text-sm">{error}</p>
            </div>
            {!loading && (
              <button
                type="button"
                onClick={() => void load()}
                className={styles.secondaryBtn}
              >
                <RefreshCw className="size-3.5" />
                <span>{ar ? "إعادة المحاولة" : "Retry"}</span>
              </button>
            )}
          </div>
        )}

        {loading && !profileReady && (
          <div
            role="status"
            className={`${styles.alertBox} ${styles.alertBoxPending}`}
          >
            <Clock className="size-5 shrink-0 animate-spin text-[var(--pr-gold)]" />
            <span>
              {ar
                ? "جارٍ قراءة بيانات الملف الشخصي والتراخيص…"
                : "Loading profile details and licenses…"}
            </span>
          </div>
        )}

        {/* Active Commercial Terms + Department Links */}
        {isEffectivelyActive && profile && (
          <section
            aria-label={
              ar ? "اتفاقك المالي المعتمد" : "Approved financial agreement"
            }
            className="space-y-4"
          >
            <div className={styles.agreementGrid}>
              <div className={styles.agreementItem}>
                <span className={styles.agreementLabel}>
                  {ar
                    ? "عمولة المنصة على كل عرض"
                    : "Per-Proposal Platform Commission"}
                </span>
                <span className={styles.agreementValue}>
                  {effectiveCommissionDisplay}
                </span>
              </div>
              <div className={styles.agreementItem}>
                <span className={styles.agreementLabel}>
                  {ar
                    ? "نطاق قيمة العروض المسموح"
                    : "Authorized Offer Range"}
                </span>
                <span className={styles.agreementValue}>
                  {profile.minOffer ?? 0} –{" "}
                  {profile.maxOffer && profile.maxOffer > 0
                    ? profile.maxOffer
                    : ar
                      ? "غير محدد"
                      : "Unlimited"}{" "}
                  {profile.maxOffer && profile.maxOffer > 0
                    ? ar
                      ? "ريال"
                      : "SAR"
                    : ""}
                </span>
              </div>
              <div className={styles.agreementItem}>
                <span className={styles.agreementLabel}>
                  {ar ? "طرق التقديم المصرح بها" : "Approved Delivery Modes"}
                </span>
                <span className={styles.agreementValue}>
                  {profile.deliveryModes
                    ?.map((m) => deliveryLabel(m, ar))
                    .join("، ") || (ar ? "غير محدد" : "None")}
                </span>
              </div>
            </div>

            {(hasMarketingDept || hasLegalDept) && (
              <div
                className={`${styles.statusCard} flex-col sm:flex-row sm:items-center sm:justify-between`}
              >
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[var(--pr-ink)]">
                    {ar
                      ? "مساحة عمل القسم المخصصة لك"
                      : "Your Department Provider Workspace"}
                  </h2>
                  <p className="text-sm text-[var(--pr-muted)]">
                    {ar
                      ? "تُدار فرص مزودي التسويق والقانونية في مساحات الأقسام المخصصة، منفصلة عن فرص الخدمات العامة."
                      : "Marketing and legal provider opportunities are managed inside their dedicated department workspaces."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hasMarketingDept && (
                    <Link
                      href="/marketing/providers"
                      className={styles.primaryBtn}
                    >
                      <ExternalLink className="size-4" />
                      <span>
                        {ar
                          ? "الدخول لمساحة مزودي التسويق"
                          : "Open Marketing Providers"}
                      </span>
                    </Link>
                  )}
                  {hasLegalDept && (
                    <Link
                      href="/services/legal/providers"
                      className={styles.primaryBtn}
                    >
                      <ExternalLink className="size-4" />
                      <span>
                        {ar
                          ? "الدخول لمساحة مزودي القانونية"
                          : "Open Legal Providers"}
                      </span>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* General Opportunities Marketplace (Only when effectively active & general access) */}
        {showGeneralOpportunities && (
          <section
            aria-label={ar ? "فرص الطلبات المتاحة" : "Available opportunities"}
            className="space-y-4"
          >
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>
                  {ar
                    ? "طلبات الخدمات العامة المتاحة"
                    : "Available General Service Requests"}
                </h2>
                <p className="text-xs text-[var(--pr-muted)] mt-0.5">
                  {ar
                    ? "يمكنك استعراض طلبات الخدمات العامة. تقديم العروض متاح فقط للخدمات المعتمدة في ملفك."
                    : "Browse general service requests. Submitting offers is enabled only for your approved service grants."}
                </p>
              </div>
              {total > 0 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--pr-surface-subtle)] border border-[var(--pr-border)]">
                  {ar
                    ? `إجمالي الفرص: ${total}`
                    : `Total opportunities: ${total}`}
                </span>
              )}
            </div>

            <ServiceCategoryBrowser
              excludeDepartmentCategories
              value={serviceSelection}
              onChange={(value) => {
                ++loadRevision.current;
                setOpportunities([]);
                setTotal(0);
                setOpportunitiesLoading(true);
                setOpportunityError("");
                setServiceSelection(value);
                setPage(1);
                setDisplayedPage(1);
              }}
              grants={profile?.categories}
              serviceGrants={profile?.services}
            />

            {loading || opportunitiesLoading ? (
              <div
                role="status"
                className={`${styles.alertBox} ${styles.alertBoxPending}`}
              >
                <RefreshCw className="size-4 animate-spin text-[var(--pr-gold)]" />
                <span>
                  {ar
                    ? "جارٍ جلب وتحديث الفرص المتاحة…"
                    : "Loading available requests…"}
                </span>
              </div>
            ) : opportunityError ? (
              <div
                role="alert"
                className={`${styles.alertBox} ${styles.alertBoxDanger}`}
              >
                <AlertCircle className="size-5 shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold">
                    {ar
                      ? "تعذر تحميل الفرص:"
                      : "Could not load requests:"}
                  </p>
                  <p className="text-sm">{opportunityError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void load(page)}
                  className={styles.secondaryBtn}
                >
                  <RefreshCw className="size-3.5" />
                  <span>{ar ? "إعادة المحاولة" : "Retry"}</span>
                </button>
              </div>
            ) : !opportunities.length ? (
              <div className={`${styles.alertBox} ${styles.alertBoxPending}`}>
                <FileText className="size-5 shrink-0 text-[var(--pr-gold)]" />
                <span>
                  {ar
                    ? "لا توجد طلبات خدمات عامة مطابقة لاختيارك حالياً."
                    : "No matching general service requests found right now."}
                </span>
              </div>
            ) : (
              <div className={styles.opportunitiesGrid}>
                {opportunities.map((item) => (
                  <ProviderOpportunityCard
                    key={item.id}
                    item={item}
                    profile={profile}
                    licenseBlocked={licenseBlocked}
                    isPageLoading={loading || refreshing || opportunitiesLoading}
                    isBusy={busy}
                    ar={ar}
                    onSelect={(opp) => {
                      setSelected(opp);
                      setAmount("");
                      setOfferNote("");
                      setOfferError("");
                      const modes = opp.availableDeliveryModes ??
                        profile?.deliveryModes ?? ["online"];
                      setMode(modes[0] || "online");
                    }}
                  />
                ))}
              </div>
            )}

            {total > 30 && (
              <nav
                aria-label={ar ? "تنقل الصفحات" : "Pagination"}
                className={styles.paginationBar}
              >
                <button
                  type="button"
                  disabled={
                    displayedPage <= 1 ||
                    loading ||
                    refreshing ||
                    opportunitiesLoading
                  }
                  onClick={() => setPage(displayedPage - 1)}
                  className={styles.secondaryBtn}
                >
                  {ar ? "السابق" : "Previous"}
                </button>
                <span className={styles.pageIndicator}>
                  {displayedPage} / {Math.ceil(total / 30)}
                </span>
                <button
                  type="button"
                  disabled={
                    displayedPage * 30 >= total ||
                    loading ||
                    refreshing ||
                    opportunitiesLoading
                  }
                  onClick={() => setPage(displayedPage + 1)}
                  className={styles.secondaryBtn}
                >
                  {ar ? "التالي" : "Next"}
                </button>
              </nav>
            )}
          </section>
        )}

        {/* Nafath Verification Section (when applicable and not active/rejected/suspended) */}
        {!loading && profileReady && showNafathBlock && (
          <section
            aria-label={
              ar ? "توثيق الهوية عبر نفاذ" : "Nafath Identity Verification"
            }
            className={styles.nafathCard}
          >
            <div className={styles.formSectionHeader}>
              <h2 className={styles.formSectionTitle}>
                {ar
                  ? "توثيق الهوية عبر نفاذ"
                  : "Nafath Identity Verification"}
              </h2>
              <p className={styles.formSectionSubtitle}>
                {ar
                  ? "أكمل التحقق عبر نفاذ الوطني. يكتمل التفعيل بعد موافقة الإدارة والتحقق من الهوية وسداد أي رسوم تفعيل مقررة."
                  : "Complete Nafath verification. Account activation requires admin approval, verified identity, and settlement of any activation invoice."}
              </p>
            </div>

            <NafathVerification
              userId={user.id}
              verifiedAt={user.nafathVerifiedAt}
              onVerified={(updatedUser) => {
                updateUser(updatedUser);
                void load();
              }}
            />

            {isIdentityVerified && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-xs text-[var(--pr-muted)]">
                  {ar
                    ? "تم توثيق هويتك عبر نفاذ بنجاح. حدّث الحالة لعرض التحديث."
                    : "Your identity is verified via Nafath. Refresh status to update."}
                </span>
                <button
                  type="button"
                  onClick={() => void load()}
                  className={styles.secondaryBtn}
                >
                  <RefreshCw className="size-3.5" />
                  <span>{ar ? "تحديث الحالة" : "Refresh status"}</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* Onboarding / Registration Form (new applicant or pending_review update) */}
        {!loading && profileReady && !isEffectivelyActive && canEditApplication && (
          <>
            {!profile && inviteState === "checking" && (
              <div
                role="status"
                className={`${styles.alertBox} ${styles.alertBoxPending}`}
              >
                <Clock className="size-5 shrink-0 animate-spin text-[var(--pr-gold)]" />
                <span>
                  {ar
                    ? "جارٍ التحقق من صلاحية رابط الدعوة…"
                    : "Validating invitation link…"}
                </span>
              </div>
            )}

            {!profile && inviteState === "invalid" && (
              <div
                role="alert"
                className={`${styles.alertBox} ${styles.alertBoxDanger} flex-wrap items-center justify-between`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-[240px]">
                  <AlertCircle className="size-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      {ar
                        ? "رابط الدعوة غير صالح أو منتهي"
                        : "Invalid or Expired Invitation"}
                    </p>
                    <p className="text-sm mt-0.5">{inviteError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startPublicApplication}
                  className={styles.secondaryBtn}
                >
                  {ar
                    ? "التقديم بدون دعوة (طلب عام)"
                    : "Apply without an invitation"}
                </button>
              </div>
            )}

            {!profile && inviteState === "public" && (
              <div
                role="status"
                className={`${styles.alertBox} ${styles.alertBoxPending}`}
              >
                <FileText className="size-5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    {ar ? "تقديم طلب انضمام عام" : "Public Provider Application"}
                  </p>
                  <p className="text-sm mt-0.5">
                    {ar
                      ? "يمكنك تعبئة بياناتك وإرسال طلب الانضمام مباشرة. ستراجع الإدارة الطلب وتحدد الصلاحيات ورسوم التفعيل إن وجدت."
                      : "Complete your profile to submit a public application. Administration will review your application, assign permitted services, and configure activation terms."}
                  </p>
                </div>
              </div>
            )}

            {!profile && inviteState === "valid" && (
              <div
                role="status"
                className={`${styles.alertBox} ${styles.alertBoxSuccess}`}
              >
                <CheckCircle2 className="size-5 shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold">
                    {ar ? "رابط الدعوة صالح" : "Valid Invitation Link"}
                  </p>
                  <p className="text-sm mt-0.5">
                    {ar
                      ? "تم تحميل المسار والخدمات المقترحة من الدعوة. أكمل بياناتك وأرسل الطلب لمراجعة الإدارة وتوثيق نفاذ."
                      : "Invitation defaults have been prefilled. Complete your profile and submit for admin review and Nafath verification."}
                    {inviteDestination
                      ? ` · ${ar ? "الوجهة المقترحة:" : "Destination:"} ${providerDestinationLabel(inviteDestination, ar)}`
                      : ""}
                    {inviteExpiresAt
                      ? ` (${ar ? "ينتهي:" : "Expires:"} ${new Date(inviteExpiresAt).toLocaleString(ar ? "ar-SA" : "en-US")})`
                      : ""}
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={apply} className={styles.formContainer}>
              <div className={styles.formSectionHeader}>
                <h2 className={styles.formSectionTitle}>
                  {profile
                    ? ar
                      ? "تعديل واستكمال بيانات الطلب"
                      : "Update Application & Credentials"
                    : ar
                      ? "طلب التسجيل كمزود خدمة"
                      : "Provider Registration Application"}
                </h2>
                <p className={styles.formSectionSubtitle}>
                  {ar
                    ? "اختر الوجهة المناسبة لنشاطك وأكمل البيانات والوثائق المطلوبة."
                    : "Choose your destination track and complete the required credentials and documents."}
                </p>
              </div>

              {/* Section 1: Destination, Kind & Service Grants */}
              <div className={styles.formSection}>
                <div className={styles.formSectionHeader}>
                  <h3 className={styles.formSectionTitle}>
                    {ar
                      ? "1. مسار العمل والخدمات المطلوبة"
                      : "1. Destination Track & Services"}
                  </h3>
                </div>

                <div className={styles.formGrid}>
                  <label className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar ? "مسار الانضمام / القسم" : "Provider Destination"}
                      </span>
                      <span className="text-xs text-rose-500">*</span>
                    </span>
                    <select
                      className={styles.fieldSelect}
                      value={destination}
                      disabled={!!profile || inviteState !== "public"}
                      onChange={(e) => {
                        const nextDest = e.target.value as ProviderDestination;
                        markDirty("destination");
                        setDestination(nextDest);
                        if (nextDest !== "legal") {
                          markDirty("kind");
                          setKind("general");
                        }
                        markDirty("specializationId");
                        setSpecializationId("");
                        if (nextDest !== "services") {
                          markDirty("requestedServices");
                          setRequestedServices([]);
                        }
                      }}
                    >
                      <option value="services">
                        {providerDestinationLabel("services", ar)}
                      </option>
                      <option value="marketing">
                        {providerDestinationLabel("marketing", ar)}
                      </option>
                      <option value="legal">
                        {providerDestinationLabel("legal", ar)}
                      </option>
                    </select>
                  </label>

                  {destination === "legal" && (
                    <label className={styles.fieldLabel}>
                      <span className={styles.fieldLabelSpan}>
                        <span>{ar ? "الصفة القانونية" : "Legal Role"}</span>
                        <span className="text-xs text-rose-500">*</span>
                      </span>
                      <select
                        className={styles.fieldSelect}
                        value={kind}
                        disabled={!!profile}
                        onChange={(e) => {
                          markDirty("kind");
                          setKind(e.target.value as "general" | "notary");
                        }}
                      >
                        <option value="general">
                          {ar ? "محامي / مستشار قانوني" : "Lawyer / Legal Advisor"}
                        </option>
                        <option value="notary">
                          {ar ? "موثق معتمد" : "Licensed Notary"}
                        </option>
                      </select>
                    </label>
                  )}

                  {(specializations.some((item) => matchesSpecialization(item, selectedCategoriesForFields)) ||
                      !!profile?.specializationId) && (
                      <label className={styles.fieldLabel}>
                        <span className={styles.fieldLabelSpan}>
                          <span>
                            {ar ? "تخصص المزود المعتمد" : "Specialization"}
                          </span>
                        </span>
                        <select
                          disabled={!selectedCategoriesForFields.length}
                          value={specializationId}
                          onChange={(e) => {
                            markDirty("specializationId");
                            setSpecializationId(e.target.value);
                          }}
                          className={styles.fieldSelect}
                        >
                          <option value="">
                            {ar
                              ? "مزود خدمات عام"
                              : "General service provider"}
                          </option>
                          {profile?.specializationId &&
                            !specializations.some(
                              (item) =>
                                item.id === profile.specializationId &&
                                item.enabled,
                            ) && (
                              <option value={profile.specializationId}>
                                {profile.specializationTitle ||
                                  profile.specializationId}{" "}
                                — {ar ? "تخصص سابق" : "Previous specialization"}
                              </option>
                            )}
                          {specializations
                            .filter((item) =>
                              matchesSpecialization(
                                item,
                                selectedCategoriesForFields,
                              ),
                            )
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.title}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                </div>

                {destination === "services" ? (
                  <fieldset className="space-y-2 border-0 p-0 m-0">
                    <legend className="text-sm font-semibold text-[var(--pr-ink)] mb-2">
                      {ar
                        ? "الخدمات المطلوب تقديمها (اختر خدمة واحدة أو أكثر)"
                        : "Requested General Services (select one or more)"}{" "}
                      *
                    </legend>
                    <ServiceGrantPicker
                      excludeDepartmentCategories
                      selected={requestedServices}
                      onChange={(nextGrants) => {
                        markDirty("requestedServices");
                        setRequestedServices(nextGrants);
                        setSpecializationId("");
                      }}
                    />
                  </fieldset>
                ) : (
                  <div className={`${styles.alertBox} ${styles.alertBoxPending}`}>
                    <Briefcase className="size-5 shrink-0" />
                    <p className="text-sm">
                      {destination === "marketing"
                        ? ar
                          ? "تم اختيار مسار التسويق العقاري. لا يلزم اختيار خدمات عامة؛ ستعمل بعد الاعتماد ضمن مساحة مزودي التسويق."
                          : "Marketing department selected. No general service selection is required; upon activation you will work in the Marketing Providers workspace."
                        : kind === "notary"
                          ? ar
                            ? "تم اختيار مسار التوثيق تحت الإدارة القانونية. يرجى إرفاق رقم ومستند ترخيص التوثيق؛ ستعمل بعد الاعتماد ضمن مساحة مزودي القسم القانوني."
                            : "Licensed Notary under Legal selected. Please provide your notary license number and document; upon activation you will work in the Legal Providers workspace."
                          : ar
                            ? "تم اختيار مسار الخدمات القانونية. لا يلزم اختيار خدمات عامة؛ ستعمل بعد الاعتماد ضمن مساحة مزودي القسم القانوني."
                            : "Legal department selected. No general service selection is required; upon activation you will work in the Legal Providers workspace."}
                    </p>
                  </div>
                )}
              </div>

              {/* Section 2: Location & Delivery Modes */}
              <div className={styles.formSection}>
                <div className={styles.formSectionHeader}>
                  <h3 className={styles.formSectionTitle}>
                    {ar
                      ? "2. النطاق الجغرافي وطرق تقديم الخدمة"
                      : "2. Geographic Scope & Delivery Modes"}
                  </h3>
                </div>

                <div className={styles.formGrid}>
                  <label className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar ? "المدينة الرئيسية للعمل" : "Operating City"}
                      </span>
                      <span className="text-xs text-rose-500">*</span>
                    </span>
                    <input
                      required
                      type="text"
                      maxLength={100}
                      className={styles.fieldInput}
                      value={city}
                      onChange={(e) => {
                        markDirty("city");
                        setCity(e.target.value);
                      }}
                      placeholder={ar ? "مثال: الرياض" : "e.g. Riyadh"}
                    />
                  </label>

                  <div className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar
                          ? "طرق التنفيذ المتاحة"
                          : "Available Delivery Modes"}
                      </span>
                      <span className="text-xs text-rose-500">*</span>
                    </span>
                    <div className={styles.checkboxGroup}>
                      {(["online", "in_person"] as const).map(
                        (deliveryMode) => (
                          <label
                            key={deliveryMode}
                            className={styles.checkboxLabel}
                          >
                            <input
                              type="checkbox"
                              checked={deliveryModes.includes(deliveryMode)}
                              onChange={() => {
                                markDirty("deliveryModes");
                                setDeliveryModes((current) =>
                                  current.includes(deliveryMode)
                                    ? current.filter(
                                        (item) => item !== deliveryMode,
                                      )
                                    : [...current, deliveryMode],
                                );
                              }}
                              className={styles.checkboxInput}
                            />
                            <span>{deliveryLabel(deliveryMode, ar)}</span>
                          </label>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: License & Documents */}
              <div className={styles.formSection}>
                <div className={styles.formSectionHeader}>
                  <h3 className={styles.formSectionTitle}>
                    {ar
                      ? "3. بيانات الترخيص والمستندات الثبوتية"
                      : "3. License Credentials & Documents"}
                  </h3>
                  <p className={styles.formSectionSubtitle}>
                    {ar
                      ? "أدخل التواريخ الميلادية المطابقة للترخيص الرسمي."
                      : "Enter Gregorian dates matching official license."}
                  </p>
                </div>

                <div className={styles.formGrid}>
                  <label className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar ? "رقم الترخيص المهني" : "License Number"}
                      </span>
                      {destination === "legal" && kind === "notary" && (
                        <span className="text-xs text-rose-500">*</span>
                      )}
                    </span>
                    <input
                      required={destination === "legal" && kind === "notary"}
                      type="text"
                      maxLength={100}
                      className={styles.fieldInput}
                      value={licenseNumber}
                      onChange={(e) => {
                        markDirty("licenseNumber");
                        setLicenseNumber(e.target.value);
                      }}
                      placeholder={
                        ar
                          ? "رقم رخصة العمل أو المحاماة أو التوثيق"
                          : "Official license number"
                      }
                    />
                  </label>

                  <label className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar
                          ? "تاريخ إصدار الترخيص (ميلادي)"
                          : "License Issue Date (Gregorian)"}
                      </span>
                    </span>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={licenseIssueDate}
                      max={licenseExpiryDate || undefined}
                      onChange={(e) => {
                        markDirty("licenseIssueDate");
                        setLicenseIssueDate(e.target.value);
                      }}
                    />
                    {licenseIssueDate && (
                      <span className="text-xs text-[var(--pr-muted)]">
                        {formatLicenseDate(licenseIssueDate, ar)}
                      </span>
                    )}
                  </label>

                  <label className={styles.fieldLabel}>
                    <span className={styles.fieldLabelSpan}>
                      <span>
                        {ar
                          ? "تاريخ انتهاء الترخيص (ميلادي)"
                          : "License Expiry Date (Gregorian)"}
                      </span>
                    </span>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={licenseExpiryDate}
                      min={licenseIssueDate || undefined}
                      onChange={(e) => {
                        markDirty("licenseExpiryDate");
                        setLicenseExpiryDate(e.target.value);
                      }}
                    />
                    {licenseExpiryDate && (
                      <span className="text-xs text-[var(--pr-muted)]">
                        {formatLicenseDate(licenseExpiryDate, ar)}
                      </span>
                    )}
                  </label>
                </div>

                <div className={styles.fieldLabel}>
                  <span className={styles.fieldLabelSpan}>
                    <span>
                      {ar
                        ? "مستند الترخيص أو السجل التجاري (PDF أو صورة حتى 5 ميجابايت)"
                        : "License / Registration Document (PDF or image up to 5 MB)"}
                    </span>
                    {destination === "legal" && kind === "notary" && (
                      <span className="text-xs text-rose-500">*</span>
                    )}
                  </span>

                  <label className={styles.uploadZone}>
                    <UploadCloud className="size-6 text-[var(--pr-gold)]" />
                    <span className="text-sm font-medium text-[var(--pr-ink)]">
                      {ar
                        ? "اضغط هنا لاختيار الملف من جهازك"
                        : "Click to select a file"}
                    </span>
                    <span className="text-xs text-[var(--pr-muted)]">
                      PDF, PNG, JPG, WebP (
                      {ar ? "الحد الأقصى 5 ميجابايت" : "Max 5 MB"})
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      disabled={busy}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void upload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {licenseDocument && (
                    <div className={styles.fileActive}>
                      <span className="inline-flex items-center gap-2 text-[var(--pr-ink)]">
                        <FileCheck className="size-4 text-emerald-600" />
                        <span>
                          {ar ? "تم إرفاق المستند بنجاح" : "Document attached"}
                        </span>
                      </span>
                      <a
                        href={licenseDocument}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[var(--pr-gold)] underline"
                      >
                        <ExternalLink className="size-3.5" />
                        <span>{ar ? "معاينة الملف" : "View"}</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 4: Dynamic Fields & Notes */}
              <div className={styles.formSection}>
                <div className={styles.formSectionHeader}>
                  <h3 className={styles.formSectionTitle}>
                    {ar
                      ? "4. معلومات إضافية ومتطلبات تخصصية"
                      : "4. Additional Details & Requirements"}
                  </h3>
                </div>

                {registrationFields
                  .filter((field) =>
                    matchesFieldCategories(field, selectedCategoriesForFields),
                  )
                  .map((field) => (
                    <label key={field.id} className={styles.fieldLabel}>
                      <span className={styles.fieldLabelSpan}>
                        <span>
                          {field.label}
                          {field.required && " *"}
                        </span>
                      </span>
                      {field.type === "textarea" ? (
                        <textarea
                          required={field.required}
                          maxLength={2000}
                          value={registrationAnswers[field.id] || ""}
                          onChange={(e) => {
                            markDirty("registrationAnswers");
                            setRegistrationAnswers((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }));
                          }}
                          className={styles.fieldTextarea}
                        />
                      ) : (
                        <input
                          type={field.type === "number" ? "number" : "text"}
                          step={field.type === "number" ? "any" : undefined}
                          required={field.required}
                          maxLength={2000}
                          value={registrationAnswers[field.id] || ""}
                          onChange={(e) => {
                            markDirty("registrationAnswers");
                            setRegistrationAnswers((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }));
                          }}
                          className={styles.fieldInput}
                        />
                      )}
                    </label>
                  ))}

                <label className={styles.fieldLabel}>
                  <span className={styles.fieldLabelSpan}>
                    <span>
                      {ar
                        ? "ملاحظات إضافية للإدارة"
                        : "Additional Notes to Admin"}
                    </span>
                  </span>
                  <textarea
                    maxLength={2000}
                    className={styles.fieldTextarea}
                    value={notes}
                    onChange={(e) => {
                      markDirty("notes");
                      setNotes(e.target.value);
                    }}
                    placeholder={
                      ar
                        ? "أي تفاصيل أخرى أو خبرات ترغب في توضيحها لفريق المراجعة…"
                        : "Any additional details or certifications you wish to share…"
                    }
                  />
                </label>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[var(--pr-border-subtle)]">
                <span className="text-xs text-[var(--pr-muted)]">
                  {ar
                    ? "بحفظ البيانات، أنت تقر بصحة كافة المعلومات والوثائق المرفوعة."
                    : "By saving, you confirm the accuracy of all submitted credentials."}
                </span>

                <button
                  type="submit"
                  disabled={
                    busy ||
                    submittingApply ||
                    (!profile &&
                      inviteState !== "public" && inviteState !== "valid") ||
                    (destination === "services" && !requestedServices.length) ||
                    !deliveryModes.length ||
                    (destination === "legal" &&
                      kind === "notary" &&
                      !licenseDocument)
                  }
                  className={styles.primaryBtn}
                >
                  {submittingApply ? (
                    <>
                      <RefreshCw className="size-4 animate-spin" />
                      <span>{ar ? "جارٍ إرسال الطلب…" : "Submitting…"}</span>
                    </>
                  ) : (
                    <>
                      <FileCheck className="size-4" />
                      <span>
                        {profile
                          ? ar
                            ? "حفظ التعديلات"
                            : "Save Changes"
                          : ar
                            ? "إرسال الطلب للمراجعة"
                            : "Submit Application"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}

        {/* Shared Offer Modal */}
        <ProviderOfferDialog
          selected={selected}
          profile={profile}
          amount={amount}
          mode={mode}
          offerNote={offerNote}
          offerError={offerError}
          busy={busy}
          submittingOffer={submittingOffer}
          licenseBlocked={licenseBlocked}
          ar={ar}
          onAmountChange={setAmount}
          onModeChange={setMode}
          onNoteChange={setOfferNote}
          onClose={() => {
            setSelected(null);
            setOfferError("");
          }}
          onSubmit={submitOffer}
        />
      </div>
    </main>
  );
}
