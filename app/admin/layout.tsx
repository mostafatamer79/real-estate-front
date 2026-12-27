"use client";
import MobileAppHeader from "@/app/src/components/MobileAppHeader";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Home,
  Users,
  Settings,
  ShoppingBag,
  CreditCard,
  Receipt,
  MessageSquare,
  ShieldAlert,
  Megaphone,
  Briefcase,
  Wallet,
  LogOut,
  ChevronRight,
  Menu,
  X,
  User as UserIcon,
  ArrowLeft,
  Scale,
  FileText,
  Wrench,
  Headphones,
  BarChart3,
  LineChart,
  MapPinned,
  Building2,
  Percent,
  TrendingUp
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { motion, AnimatePresence } from "framer-motion";
import SoonBadge from "../src/components/SoonBadge";

function AdminLayoutShell({ children }: { children: React.ReactNode }) {
  const { t, language } = useLanguage();
  const { settings } = useTheme();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [user, setUser] = useState<any>(null);
  const isRtl = language === 'ar';

  useEffect(() => {
    // Default to closed on small screens (mobile/tablet).
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setIsSidebarOpen(false);
    }
  }, []);

  const closeSidebarIfMobile = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setIsSidebarOpen(false);
    }
  };

  useEffect(() => {
    const checkAuth = () => {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          setUser(parsedUser);

          // Role-based protection: non-admins should be kicked out of /admin
          if (parsedUser.role !== 'admin') {
            console.warn("Access denied. Admin role required.");
            router.push('/');
          }
        } catch (e) {
          console.error("Failed to parse user", e);
          router.replace('/login');
        }
      } else {
        router.replace('/login');
      }
    };

    checkAuth();

    // Listen for auth changes (e.g. login from another component)
    window.addEventListener('auth-change', checkAuth);

    return () => {
      window.removeEventListener('auth-change', checkAuth);
    };
  }, [router]);

// ...existing code...
  const menuSections = [
    {

      title: '',
      items: [
        { id: 'home', href: '/details', icon: Home, label: isRtl ? 'الصفحة الرئيسية' : 'Homepage' },
      ]
    },
    {
      title: isRtl ? 'الإدارة المالية للمنصة' : 'Platform Financial Management',
      items: [
        { id: 'finance-dashboard', href: '/admin/wallet?section=financial', label: isRtl ? 'لوحة مالية' : 'Finance Dashboard' },
        { id: 'finance-transactions-tab', href: '/admin/wallet?section=transactions', label: isRtl ? 'العمليات' : 'Transactions' },
        { id: 'finance-payments', href: '/admin/wallet?section=payments', label: isRtl ? 'المدفوعات' : 'Payments' },
        { id: 'finance-expenses', href: '/admin/wallet?section=expenses', label: isRtl ? 'المصروفات' : 'Expenses' },
        { id: 'finance-reports', href: '/admin/wallet?section=reports', label: isRtl ? 'التقارير' : 'Reports' },
        { id: 'finance-settlements', href: '/admin/wallet?section=settlements', label: isRtl ? 'التسويات' : 'Settlements' },
        { id: 'finance-service-requests', href: '/admin/wallet?section=service_requests', label: isRtl ? 'إدارة الخدمات' : 'Service Requests' },
      ]
    },
    {
      title: isRtl ? 'الرئيسية' : 'Workspace',
      items: [
        { id: 'dashboard', href: '/admin/dashboard', label: isRtl ? ' لوح التحكم' : 'Dashboard' },
        { id: 'users', href: '/admin/users', label: isRtl ? ' المستخدمين' : 'Users' },
        { id: 'subscriptions', href: '/admin/subscriptions', label: isRtl ? ' الاشتراكات' : 'Subscriptions' },

        { id: 'map-control', href: '/admin/map-control', label: isRtl ? ' الخريطة' : 'Map' },
        { id: 'operations', href: '/admin/operations', label: isRtl ? ' الاحصائيات والعمليات' : 'Stats & Operations' },
        { id: 'trends', href: '/admin/trends', label: isRtl ? ' تحليلات والاتجاهات' : 'Analytics & Trends' },
        { id: 'customer-service', href: '/admin/customer-service', label: isRtl ? ' خدمة العملاء' : 'Customer Service' },
        { id: 'chat', href: '/internal/chat', label: isRtl ? 'الرسائل والمحادثات' : 'Messages & Chats' },
        { id: 'settings', href: '/admin/settings', label: isRtl ? 'الإعدادات والتحكم' : 'Settings & Control' },
        { id: 'info-content', href: '/admin/info-content', label: isRtl ? 'الاتفاقيات والسياسات' : 'Agreements and policies' },

      ]
    },
    {
      title: isRtl ? 'الإدارات' : 'Departments',
      items: [
        { id: 'offers', href: '/admin/offers',  label: isRtl ? 'إدارة العروض' : 'Offers Management' },
        { id: 'orders', href: '/admin/orders',  label: isRtl ? 'إدارة الطلبات' : 'Orders Management' },
        { id: 'marketing', href: '/admin/marketing', label: isRtl ? 'إدارة التسويق' : 'Marketing Management' },
        { id: 'properties-management', href: '/admin/properties-management',  label: isRtl ? 'إدارة الاملاك' : 'Properties Management' },
        { id: 'legal', href: '/admin/legal',  label: isRtl ? 'الإدارة القانونية' : 'Legal Management' },
        { id: 'service-providers', href: '/admin/service-providers', icon: Wrench, label: isRtl ? 'مزودو الخدمات والموثقون' : 'Providers and notaries' },
        { id: 'service-requests', href: '/admin/service-requests', label: isRtl ? 'طلبات الخدمات' : 'Service Requests' },
      ]
    },
    {
      title: isRtl ? 'المحفظة' : 'Wallet',
      items: [
        { id: 'wallet-main', href: '/admin/wallet', icon: Wallet, label: isRtl ? 'المحفظة' : 'Wallet' },
        { id: 'invoices', href: '/admin/wallet?tab=invoices', icon: FileText, label: isRtl ? 'الفواتير' : 'Invoices' },
        { id: 'commissions', href: '/admin/wallet?tab=commissions', icon: Percent, label: isRtl ? 'العمولات' : 'Commissions' },
        { id: 'files', href: '/admin/wallet?tab=files', icon: CreditCard, label: isRtl ? 'الملفات والمستندات' : 'Files & Documents' },
        { id: 'investments', href: '/admin/wallet?tab=investments', icon: TrendingUp, label: isRtl ? 'الاستثمارات' : 'Investments' },
      ]
    },
    {
      title: isRtl ? 'الخدمات' : 'Services',
      items: [
        { id: 'post-purchase', href: '/admin/services?type=post_purchase', icon: Wrench, label: isRtl ? 'خدمات ما بعد الشراء' : 'Post-purchase Services' },
        { id: 'legal-services', href: '/admin/services?type=legal', icon: ShieldAlert, label: isRtl ? 'الخدمات القانونية' : 'Legal Services' },
        { id: 'construction', href: '/admin/services?type=construction', icon: Building2, label: isRtl ? 'البناء والمقاولات' : 'Construction' },
        { id: 'marketing-services', href: '/admin/services?type=marketing', icon: Megaphone, label: isRtl ? 'خدمات التسويق' : 'Marketing Services' },
        { id: 'other-services', href: '/admin/services?type=other', icon: Wrench, label: isRtl ? 'أخرى' : 'Other' },
      ]
    },


  ];
// ...existing code...

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth-change'));
    router.replace('/login');
  };

  if (!user) return null;

  return (
    <div className="calm-page calm-screen flex h-screen" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Mobile Menu Toggle */}
      <button
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className={`fixed top-[calc(0.5rem+env(safe-area-inset-top))] z-50 p-2 bg-card dark:bg-slate-900 text-foreground dark:text-white rounded-lg lg:hidden ${isRtl ? 'left-4' : 'right-4'}`}
      >
        {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile overlay */}
      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          // Desktop widths
          isSidebarOpen ? 'lg:w-64' : 'lg:w-20'
        } w-64 fixed inset-y-0 z-40 bg-background dark:bg-slate-950 text-foreground dark:text-white transition-transform lg:transition-all duration-300 ease-in-out border-border dark:border-slate-900 flex flex-col pt-safe pb-safe
        ${isRtl ? 'right-0 lg:border-l lg:border-r-0' : 'left-0 border-r'}
        ${isSidebarOpen ? 'translate-x-0' : isRtl ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Logo Section */}
        <div className="p-3 sm:p-6 border-b border-border dark:border-white/5 flex items-center gap-3">
          <Image
            src={settings.isDark ? (settings.logoWhiteUrl || "/icons/white.png") : (settings.logoBlackUrl || "/icons/black.png")}
            alt="Logo"
            width={isSidebarOpen ? 150 : 44}
            height={settings.logoHeight || 44}
            className="object-contain w-auto max-w-[120px] sm:max-w-[160px] transition-all duration-300"
            style={{ height: isSidebarOpen ? `${settings.logoHeight || 44}px` : '36px' }}
            priority
          />
          {isSidebarOpen && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-black tracking-tighter text-lg whitespace-nowrap uppercase"
            >
              <span className="text-muted-foreground">{settings.textOverrides?.['admin_badge'] || 'ADMIN'}</span>
            </motion.span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 hide-scrollbar">
          {menuSections.map((section, sIdx) => {
            const visibleItems = section.items;

            if (visibleItems?.length === 0) return null;

            return (
              <div key={sIdx} className="space-y-1.5">
                {section.title && isSidebarOpen && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {section.title}
                  </div>
                )}
                {!isSidebarOpen && section.title && sIdx > 0 && (
                  <div className="h-[1px] bg-muted dark:bg-card/5 my-3 mx-2" />
                )}
                <div className="space-y-1.5">
                  {visibleItems?.map((item) => {
                    const [itemPath] = item.href.split('?');
                    const itemSearch = item.href.includes('?') ? new URLSearchParams(item.href.split('?')[1]) : null;
                    const isActive = pathname === itemPath && (
                      itemSearch
                        ? Array.from(itemSearch.entries()).every(([key, value]) => searchParams.get(key) === value)
                        : !Array.from(searchParams.keys()).some((key) => ['tab', 'type', 'section'].includes(key))
                    );

                    const hrefToSection: Record<string, string> = {
                      '/admin/wallet': 'financial',
                      '/admin/transactions': 'financial',
                      '/admin/marketing': 'marketing',
                      '/admin/services': 'services',
                      '/admin/legal': 'disputes',
                      '/admin/packages': 'subscriptions',
                      '/admin/customer-service': 'customerservice',
                    };

                    const hrefToModule: Record<string, string> = {
                      '/admin/dashboard': 'dashboard',
                      '/admin/users': 'users',
                      '/admin/subscriptions': 'subscriptions',
                      '/admin/transactions': 'finance',
                      '/admin/map-control': 'map_control',
                      '/admin/operations': 'operations',
                      '/admin/trends': 'trends',
                      '/admin/customer-service': 'customer_service',
                      '/internal/chat': 'chat',
                      '/admin/settings': 'settings',
                      '/admin/offers': 'offers',
                      '/admin/orders': 'orders',
                      '/admin/marketing': 'marketing',
                      '/admin/properties-management': 'properties',
                      '/admin/legal': 'legal',
                      '/admin/wallet': 'wallet',
                      '/admin/services': 'service_requests',
                      '/admin/service-requests': 'service_requests',
                      '/admin/packages': 'subscriptions',
                    };

                    const sectionKey = hrefToSection[itemPath];
                    const moduleKey = hrefToModule[itemPath];
                    const moduleStatus = moduleKey ? (settings.moduleFlags?.[moduleKey] || 'enabled') : 'enabled';

                    const isSectionHidden = sectionKey && settings.sectionFlags?.[sectionKey] === 'hidden';
                    const isModuleHidden = moduleStatus === 'disabled';
                    // Public visibility must not hide the administrator's inbox.
                    if (item.id !== 'customer-service' && (isSectionHidden || isModuleHidden)) return null;

                    const showAdminStatusBadge =
                      (sectionKey && settings.sectionFlags?.[sectionKey] === 'closed') ||
                      (moduleKey && moduleStatus === 'soon');

                    return (
                      <div key={item.id} className="relative group">
                        <Link
                          href={item.href}
                          onClick={(e) => {
                            closeSidebarIfMobile();
                          }}
                          aria-label={item.label}
                          aria-current={isActive ? "page" : undefined}
                          title={item.label}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all relative ${
                            isActive
                              ? 'bg-card text-foreground shadow-md shadow-white/5'
                              : 'text-muted-foreground hover:text-foreground hover:dark:text-white hover:bg-muted hover:dark:bg-card/5'
                          }`}
                        >
                          {item.id === 'customer-service' && <Headphones className="w-5 h-5 shrink-0" aria-hidden="true" />}
                          {item.id === 'home' && <Home className="w-5 h-5 shrink-0" aria-hidden="true" />}
                          {isSidebarOpen && (
                            <span className="text-xs font-black uppercase tracking-widest">{item.label}</span>
                          )}

                          {showAdminStatusBadge && isSidebarOpen && (
                            <SoonBadge className="mr-auto">
                              {(moduleStatus as any) === 'disabled' ? (isRtl ? 'معطل' : 'Off') : (t('common.soon') || 'قريباً')}
                            </SoonBadge>
                          )}

                          {!isSidebarOpen && (
                            <div className="calm-panel absolute left-full ml-4 px-3 py-2 bg-card dark:bg-slate-900 text-foreground dark:text-white text-[10px] font-black uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 border border-border dark:border-white/10 pointer-events-none">
                              {item.label} {showAdminStatusBadge ? `(${(moduleStatus as any) === 'disabled' ? (isRtl ? 'معطل' : 'Off') : (t('common.soon') || 'قريباً')})` : ''}
                            </div>
                          )}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-4 border-t border-border dark:border-white/5 space-y-3">
          {isSidebarOpen && (
            <div className="calm-panel px-3 py-3 rounded-2xl bg-muted dark:bg-card/5 border border-border dark:border-white/5 flex items-center gap-3">
              <div className="calm-icon w-8 h-8 rounded-full bg-muted dark:bg-slate-800 flex items-center justify-center text-[10px] font-black">
                {user.firstName?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black text-foreground dark:text-white truncate">{user.firstName} {user.lastName}</p>
                <p className="text-[8px] font-black text-muted-foreground truncate uppercase tracking-widest">{settings.textOverrides?.['admin_role_label'] || user.role}</p>
              </div>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:dark:text-white hover:bg-red-500/10 transition-all group"
          >
            <LogOut className="w-5 h-5 group-hover:rotate-12 transition-transform" />
              {isSidebarOpen && (
              <span className="text-xs font-black uppercase tracking-widest">{t('admin.nav.logout')}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-300 ${
          isRtl
            ? isSidebarOpen ? 'lg:mr-64' : 'lg:mr-20'
            : isSidebarOpen ? 'lg:ml-64' : 'lg:ml-20'
        }`}
      >
        <MobileAppHeader theme={settings.isDark ? 'dark' : 'light'} title={t('admin.dashboard.title') || 'لوحة التحكم'} onBack={() => router.push('/details')} />
        {/* Top Header */}
        <header className="hidden md:flex h-16 bg-card border-b border items-center justify-between px-4 sm:px-8 shrink-0">
           <div className="flex items-center gap-4">
             <Image
               src={settings.isDark ? (settings.logoWhiteUrl || '/icons/white.png') : (settings.logoBlackUrl || '/icons/black.png')}
               alt="Logo"
               width={200}
               height={settings.logoHeight || 40}
               className="object-contain w-auto"
               style={{ height: `${settings.logoHeight || 40}px` }}
             />
           </div>
           <Link
             href="/details"
             className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
           >
             <Home className="h-5 w-5" aria-hidden="true" />
             <span>{isRtl ? 'الصفحة الرئيسية' : 'Homepage'}</span>
           </Link>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto py-4 sm:py-8 px-4 sm:px-6 lg:px-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminLayoutShell>{children}</AdminLayoutShell>
    </Suspense>
  );
}
