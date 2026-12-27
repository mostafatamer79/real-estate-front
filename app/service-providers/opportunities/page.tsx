"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { loginHref, providerDepartment } from "@/lib/auth-navigation";
import { useProviderProfile } from "@/hooks/useProviderProfile";
import { canOpenProviderOpportunities } from "@/lib/redesign-chat02-provider-helpers";
import ProviderOpportunities from "@/components/providers/ProviderOpportunities";

export default function OpportunitiesPage() {
  const { user, isLoading } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";
  const { profile, loading } = useProviderProfile(user?.role === "admin" ? undefined : user?.id);
  if (isLoading || loading) return <p role="status">{ar ? "جارٍ التحميل…" : "Loading…"}</p>;
  if (user && !canOpenProviderOpportunities(user, profile)) {
    return (
      <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-xl space-y-4 p-8">
        <p>{ar ? "هذه الصفحة مخصصة لمزودي الخدمات العامة المفعّلين." : "Only active general service providers can access this page."}</p>
        <Link href="/department-hub">{ar ? "العودة إلى الإدارات" : "Back to departments"}</Link>
      </main>
    );
  }
  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <Link href="/department-hub">{ar ? "العودة إلى الإدارات" : "Back to departments"}</Link>
      <h1 className="text-2xl font-bold">{ar ? providerDepartment.labelAr : providerDepartment.labelEn}</h1>
      {user ? <ProviderOpportunities key={user.id} admin={user.role === "admin"} /> : (
        <Link href={loginHref(providerDepartment.href)}>{ar ? "تسجيل الدخول" : "Sign in"}</Link>
      )}
    </main>
  );
}
