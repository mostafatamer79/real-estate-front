// app/verify-otp/page.tsx
"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import CustomerServiceLinkLabel from "@/components/auth/CustomerServiceLinkLabel";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { hapticSuccess, hapticError } from "@/lib/haptics";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { loginHref, safeReturnTo } from "@/lib/auth-navigation";
import { otpDeadline, otpSecondsLeft } from "@/lib/otp-expiry";
import { getApiUrl } from "@/lib/api";
import styles from "./verify-otp.module.css";
import AuthFrame from "@/components/auth/AuthFrame";
import frame from "@/components/auth/sign-in.module.css";

function maskIdentifier(val: string): string {
  if (!val) return "";
  const trimmed = val.trim();
  if (trimmed.includes("@")) {
    const parts = trimmed.split("@");
    const local = parts[0] || "";
    const domain = parts.slice(1).join("@");
    if (!domain) return trimmed;
    if (local.length <= 2) {
      return `${local.charAt(0)}•••@${domain}`;
    }
    return `${local.slice(0, 2)}••••@${domain}`;
  }
  const digits = trimmed.replace(/\s+/g, "");
  if (digits.length <= 4) return digits;
  const last4 = digits.slice(-4);
  const prefix = digits.startsWith("+")
    ? digits.slice(0, 4) + " "
    : digits.startsWith("05")
    ? "05 "
    : "";
  return `${prefix}•••• ••${last4}`;
}

// --- OTP failure classification ---------------------------------------------
// Verification/resend can fail in three distinct ways:
// 1. The server rejected the code or request (HTTP 4xx with a JSON body).
// 2. The network/server could not be reached (timeout, offline, DNS failure).
// 3. The server responded with something we cannot interpret (non-JSON body or
//    an unexpected 5xx). Cases 2 and 3 are recoverable — retrying may help —
//    and must never be reported to the user as "invalid code".

const OTP_CONNECTION_ERROR_MESSAGE = {
  ar: "انتهت مهلة الاتصال أو تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.",
  en: "Connection timed out or the server could not be reached. Check your connection and try again.",
} as const;

const OTP_INVALID_RESPONSE_MESSAGE = {
  ar: "استجابة غير متوقعة من الخادم. حاول مرة أخرى بعد قليل.",
  en: "Unexpected response from the server. Please try again shortly.",
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalStringField(
  data: Record<string, unknown>,
  field: string,
): string | null {
  const value = data[field];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readServerMessage(data: unknown): string | null {
  if (!isRecord(data)) return null;
  return readOptionalStringField(data, "message");
}

/** The server answered and rejected the code/request (4xx): keep its message. */
class OtpRejectedError extends Error {
  readonly serverMessage: string | null;

  constructor(serverMessage: string | null) {
    super(serverMessage ?? "otp-rejected");
    this.name = "OtpRejectedError";
    this.serverMessage = serverMessage;
  }
}

/** Uninterpretable/unexpected response: recoverable, but not a code rejection. */
class OtpInvalidResponseError extends Error {
  constructor(reason: string) {
    super(`otp-invalid-response: ${reason}`);
    this.name = "OtpInvalidResponseError";
  }
}

function describeOtpFailure(
  err: unknown,
  language: "ar" | "en",
  t: (key: string) => string,
  rejectedFallback = "otp.errorInvalid",
): string {
  if (err instanceof OtpRejectedError) {
    // Preserve a human-readable server message verbatim; translate it only
    // when the server sent one of our dictionary keys.
    const serverMessage = err.serverMessage;
    if (serverMessage === "auth.account_inactive") {
      return language === "ar" ? "الحساب غير نشط. تواصل مع خدمة العملاء لاستعادة الدخول." : "This account is inactive. Contact support to restore access.";
    }
    if (serverMessage) {
      return t(serverMessage) !== serverMessage
        ? t(serverMessage)
        : serverMessage;
    }
    return t(rejectedFallback);
  }
  if (err instanceof OtpInvalidResponseError) {
    return language === "ar"
      ? OTP_INVALID_RESPONSE_MESSAGE.ar
      : OTP_INVALID_RESPONSE_MESSAGE.en;
  }
  // A locally-aborted request has already returned early via the abort guard,
  // so AbortError/TimeoutError here mean fetchWithTimeout timed out, and
  // TypeError means fetch failed outright (offline, DNS failure, ...).
  const errorName = err instanceof Error ? err.name : "";
  if (
    errorName === "AbortError" ||
    errorName === "TimeoutError" ||
    errorName === "TypeError"
  ) {
    return language === "ar"
      ? OTP_CONNECTION_ERROR_MESSAGE.ar
      : OTP_CONNECTION_ERROR_MESSAGE.en;
  }
  return t(rejectedFallback);
}

export default function VerifyOtpPage() {
  const pendingRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pendingRequest.current?.abort(); }; }, []);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [inputIndex, setInputIndex] = useState(0);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  const { t, language } = useLanguage();
  const router = useRouter();

  useEffect(() => {
    // Hide global header while on verify-otp to give full immersion to architectural composition
    document.body.setAttribute("data-hide-header", "true");
    return () => {
      document.body.removeAttribute("data-hide-header");
    };
  }, []);

  useEffect(() => {
    // Get email/phone from localStorage
    const pendingVerification = localStorage.getItem("pendingVerification");
    if (!pendingVerification) {
      const target = safeReturnTo(sessionStorage.getItem("authReturnTo"));
      router.replace(target ? loginHref(target) : "/login");
      return;
    }
    setEmail(pendingVerification);
    const deadline = otpDeadline(localStorage.getItem("pendingVerificationExpiresAt"));
    localStorage.setItem("pendingVerificationExpiresAt", new Date(deadline).toISOString());
    setExpiresAt(deadline);
    setTimer(otpSecondsLeft(deadline));
  }, [router]);

  useEffect(() => {
    // Auto-focus first input on mount (leftmost box visually)
    const firstInput = document.getElementById("otp-0");
    firstInput?.focus();
  }, []);

  useEffect(() => {
    if (expiresAt === null) return;
    const updateTimer = () => setTimer(otpSecondsLeft(expiresAt));
    updateTimer();
    const interval = window.setInterval(updateTimer, 1000);
    window.addEventListener("focus", updateTimer);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", updateTimer);
    };
  }, [expiresAt]);

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) { fillCode(value); return; }
    // Allow only single digits
    if (value.length <= 1 && /^\d*$/.test(value)) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);

      // Auto-focus next input if value entered (move right visually in LTR)
      if (value && index < 5) {
        const nextIndex = index + 1;
        setInputIndex(nextIndex);
        const nextInput = document.getElementById(`otp-${nextIndex}`);
        nextInput?.focus();
      }

      // Auto-focus previous input if value deleted and not first input
      if (!value && index > 0 && inputIndex === index) {
        const prevIndex = index - 1;
        setInputIndex(prevIndex);
        const prevInput = document.getElementById(`otp-${prevIndex}`);
        prevInput?.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Handle backspace
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
      setInputIndex(index - 1);
    }

    // Handle arrow keys for navigation
    if (e.key === "ArrowRight" && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
      setInputIndex(index + 1);
    }

    if (e.key === "ArrowLeft" && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
      setInputIndex(index - 1);
    }

  };

  const fillCode = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    setOtp(Array.from({ length: 6 }, (_, index) => digits[index] || ""));
    const focusIndex = Math.min(digits.length, 5);
    setInputIndex(focusIndex);
    document.getElementById(`otp-${focusIndex}`)?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fillCode(e.clipboardData.getData("text"));
  };

  const handleEditIdentifier = useCallback(() => {
    // Abort any in-flight verify/resend BEFORE navigating so a late success
    // can neither store credentials nor redirect behind the user's back.
    pendingRequest.current?.abort();
    const target = safeReturnTo(sessionStorage.getItem("authReturnTo"));
    router.replace(target ? loginHref(target) : "/login");
  }, [router]);

  const handleCustomerServiceClick = (e?: React.MouseEvent<HTMLAnchorElement>) => {
    // Cancel only navigation that actually leaves this page.
    // If the user opens support in another tab or window (Ctrl/Cmd-click,
    // shift-click, middle-click, or target="_blank"), leave the in-flight
    // verification in this tab running.
    if (e) {
      if (
        e.defaultPrevented ||
        (typeof e.button === 'number' && e.button !== 0) ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        (e.currentTarget && e.currentTarget.target === '_blank')
      ) {
        return;
      }
    }
    pendingRequest.current?.abort();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expiresAt === null || otpSecondsLeft(expiresAt) === 0) {
      setTimer(0);
      setError(language === "ar" ? "انتهت صلاحية الرمز. اطلب رمزًا جديدًا." : "This code has expired. Request a new code.");
      return;
    }
    const otpCode = otp.join("");

    if (otpCode.length !== 6) {
      setError(t("otp.errorRequired"));
      return;
    }

    // One in-flight request at a time; ignore re-entrant submits instead of
    // aborting a verification that may already be completing.
    if (pendingRequest.current) return;
    const controller = new AbortController();
    pendingRequest.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchWithTimeout(
        `${getApiUrl()}/auth/verify-otp`,
        {
          signal: controller.signal,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.includes("@") ? email : undefined,
            phone: !email.includes("@") ? email : undefined,
            otp: otpCode,
          }),
        }
      );

      let data: unknown;
      try {
        data = await response.json();
      } catch (parseError) {
        // A cancelled request stays silent; otherwise the body was not
        // interpretable JSON (proxy error page, empty 5xx body, ...).
        if (controller.signal.aborted || !mounted.current) throw parseError;
        throw new OtpInvalidResponseError("unreadable-response-body");
      }
      if (controller.signal.aborted || !mounted.current) return;

      if (!response.ok) {
        if (response.status >= 500) {
          throw new OtpInvalidResponseError(`server-error-${response.status}`);
        }
        throw new OtpRejectedError(readServerMessage(data));
      }

      if (
        !isRecord(data) ||
        typeof data.token !== "string" ||
        !data.token.trim() ||
        typeof data.refreshToken !== "string" ||
        !data.refreshToken.trim() ||
        !isRecord(data.user)
      ) {
        throw new OtpInvalidResponseError("unexpected-success-shape");
      }

      // Store user data in localStorage
      const user = data.user;
      const token = data.token;
      const refreshToken = data.refreshToken;
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("token", token);
      localStorage.setItem("refreshToken", refreshToken);

      // Dispatch custom event for reactive components (Navbar, AdminLayout)
      window.dispatchEvent(new Event("auth-change"));

      // Clear pending verification
      localStorage.removeItem("pendingVerification");
      localStorage.removeItem("pendingVerificationExpiresAt");

      const returnTo = safeReturnTo(sessionStorage.getItem("authReturnTo"));
      sessionStorage.removeItem("authReturnTo");
      if (returnTo) {
        sessionStorage.removeItem("providerRegistrationReturn");
        hapticSuccess();
        router.replace(returnTo);
        return;
      }
      sessionStorage.removeItem("providerRegistrationReturn");
      hapticSuccess();
      const named = typeof user.firstName === "string" && user.firstName.trim();
      router.replace(user.role === "admin" || named ? "/details" : "/profile");
    } catch (err: unknown) {
      if (controller.signal.aborted || !mounted.current) return;
      if (process.env.NODE_ENV !== "production") {
        console.error(
          "OTP verification error:",
          err instanceof Error ? err.name : "Unknown error"
        );
      }
      hapticError();
      setError(describeOtpFailure(err, language, t, "otp.errorInvalid"));
    } finally {
      if (mounted.current && pendingRequest.current === controller) { setIsLoading(false); pendingRequest.current = null; }
    }
  };

  const handleVerifyOtp = handleSubmit;

  const handleResendOtp = async () => {
    // One in-flight request at a time; ignore duplicate clicks instead of
    // aborting a resend that may already be completing.
    if (pendingRequest.current) return;
    const controller = new AbortController();
    pendingRequest.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchWithTimeout(
        `${getApiUrl()}/auth/resend-otp`,
        {
          signal: controller.signal,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.includes("@") ? email : undefined,
            phone: !email.includes("@") ? email : undefined,
          }),
        }
      );

      let data: unknown;
      try {
        data = await response.json();
      } catch (parseError) {
        if (controller.signal.aborted || !mounted.current) throw parseError;
        throw new OtpInvalidResponseError("unreadable-response-body");
      }
      if (controller.signal.aborted || !mounted.current) return;

      if (!response.ok) {
        if (response.status >= 500) {
          throw new OtpInvalidResponseError(`server-error-${response.status}`);
        }
        throw new OtpRejectedError(readServerMessage(data));
      }

      if (!isRecord(data) || typeof data.expiresAt !== "string") {
        throw new OtpInvalidResponseError("missing-expires-at");
      }

      const deadline = otpDeadline(data.expiresAt);
      localStorage.setItem(
        "pendingVerificationExpiresAt",
        new Date(deadline).toISOString()
      );
      setExpiresAt(deadline);
      setTimer(otpSecondsLeft(deadline));
      setError(null);
      setOtp(["", "", "", "", "", ""]);
      setInputIndex(0);

      // Focus first input again
      const firstInput = document.getElementById("otp-0");
      firstInput?.focus();
    } catch (err: unknown) {
      if (controller.signal.aborted || !mounted.current) return;
      setError(describeOtpFailure(err, language, t, "otp.errorGeneric"));
    } finally {
      if (mounted.current && pendingRequest.current === controller) { setIsLoading(false); pendingRequest.current = null; }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const maskedEmail = maskIdentifier(email);

  return (
    <AuthFrame>
      <nav className={frame.navActions}>
        <button
          type="button"
          onClick={handleEditIdentifier}
          className={frame.backLinkBtn}
          aria-label={t("common.back")}
        >
          <ArrowLeft
            className={`w-4 h-4 shrink-0 ${
              language === "en" ? "" : "rotate-180"
            }`}
          />
          <span>{t("common.back")}</span>
        </button>
      </nav>

      <section className={frame.frameCard} aria-labelledby="otp-heading">
        <div className={frame.headingBlock}>
          <h1 id="otp-heading" className={frame.headingTitle}>
            {language === "ar" ? "أدخل رمز التحقق" : "Enter verification code"}
          </h1>
          <div className={styles.recipientRow} aria-busy={expiresAt === null}>
            <span>{t("otp.sentTo")}</span>
            <strong className={styles.maskedIdentifier} dir="ltr">
              {maskedEmail}
            </strong>
            <button
              type="button"
              onClick={handleEditIdentifier}
              className={styles.editIdentifierBtn}
              aria-label={
                language === "ar"
                  ? "تعديل البريد أو رقم الجوال"
                  : "Edit email or phone number"
              }
            >
              {language === "ar" ? "تعديل" : "Change"}
            </button>
          </div>
        </div>

        {/* Verification Form */}
        <form
          onSubmit={handleVerifyOtp}
          className={styles.formElement} aria-busy={expiresAt === null}
          noValidate
        >
          {/* Six Code Slots — Always LTR */}
          <div
            className={styles.otpGrid}
            dir="ltr"
            role="group"
            aria-label={
              language === "ar"
                ? "خانة إدخال رمز التحقق المكون من 6 أرقام"
                : "6-digit verification code inputs"
            }
          >
            {otp.map((digit, index) => (
              <input
                key={index}
                id={`otp-${index}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={index === 0 ? 6 : 1}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                onFocus={() => setInputIndex(index)}
                disabled={isLoading}
                className={`${styles.otpSlot} ${
                  digit ? styles.otpSlotFilled : ""
                }`}
                dir="ltr"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={
                  language === "ar"
                    ? `الرقم ${index + 1} من 6`
                    : `Digit ${index + 1} of 6`
                }
                aria-required="true"
                aria-invalid={error ? "true" : "false"}
              />
            ))}
          </div>

          {/* Error Message with role="alert" */}
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className={styles.errorAlert}
            >
              <p>{error}</p>
            </div>
          )}

          {/* Countdown Timer without live announcement each second */}
          <div className={styles.countdownContainer}>
            <div className={styles.countdownRow}>
              <span className={styles.countdownLabel}>
                {t("otp.timeLeft")}
              </span>
              <span
                className={`${styles.countdownValue} ${
                  timer < 60 ? styles.countdownUrgent : ""
                }`}
                dir="ltr"
                aria-label={
                  language === "ar"
                    ? `الوقت المتبقي: ${Math.floor(timer / 60)} دقيقة و ${
                        timer % 60
                      } ثانية`
                    : `Time remaining: ${Math.floor(
                        timer / 60
                      )} minutes and ${timer % 60} seconds`
                }
              >
                {expiresAt === null ? "–:––" : formatTime(timer)}
              </span>
            </div>
            {expiresAt !== null && timer === 0 && (
              <p className={styles.expiredHint}>
                {language === "ar"
                  ? "انتهت مهلة الرمز الحالي. يمكنك طلب رمز جديد الآن."
                  : "Current code expired. You can request a new code now."}
              </p>
            )}
          </div>

          {/* Action Stack: Submit and Resend */}
          <div className={styles.actionStack}>
            <button
              type="submit"
              disabled={isLoading || timer === 0 || otp.join("").length !== 6}
              className={frame.submitBtn}
            >
              {isLoading ? (
                <span className={styles.btnContent}>
                  <Loader2 className={styles.spinnerIcon} />
                  <span>{t("otp.verifying")}</span>
                </span>
              ) : (
                t("otp.verifyBtn")
              )}
            </button>

            {expiresAt !== null && timer === 0 && (
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={isLoading}
                className={styles.resendButton}
              >
                {isLoading ? (
                  <span className={styles.btnContent}>
                    <Loader2 className={styles.spinnerIcon} />
                    <span>{t("otp.resending")}</span>
                  </span>
                ) : (
                  t("otp.resendBtn")
                )}
              </button>
            )}
          </div>
        </form>

        <div className={styles.footerHelp}>
          <p>{t("otp.didNotReceive")}</p>
        </div>
        <Link
          href="/customerservice"
          className={frame.customerServiceLink}
          onClick={handleCustomerServiceClick}
        >
          <CustomerServiceLinkLabel />
        </Link>
      </section>
    </AuthFrame>
  );
}
