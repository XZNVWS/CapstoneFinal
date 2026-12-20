"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { buildOrderAlerts } from "@/features/alerts/lib/alerts";
import { setLocale, tr, useLocale, type Locale } from "@/shared/lib/i18n";
import { toggleTheme, useTheme } from "@/shared/lib/theme";
import { isCompletedOrder } from "@/features/orders/lib/orders";
import { DEFAULT_OWNER_PROFILE, getOwnerProfile } from "@/features/auth/lib/owner";
import { endSession, getSessionIdentity } from "@/features/auth/lib/session";
import {
  getSidebarServerSnapshot,
  getSidebarSnapshot,
  subscribeSidebar,
  toggleSidebar,
} from "@/shared/lib/sidebar-store";
import {
  AlertIcon,
  BellIcon,
  ClipboardListIcon,
  CloseIcon,
  HomeIcon,
  LogoutIcon,
  MailIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
  SparklesIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";

type NavBadge = "orders" | "alerts";

let cachedOwnerIdentity: string | null = null;
let cachedOwnerProfile = DEFAULT_OWNER_PROFILE;

/** Snapshot stabil agar useSyncExternalStore tidak memicu render berulang. */
function getOwnerProfileSnapshot() {
  const identity = getSessionIdentity();
  if (identity !== cachedOwnerIdentity) {
    cachedOwnerIdentity = identity;
    cachedOwnerProfile = getOwnerProfile(identity);
  }
  return cachedOwnerProfile;
}

function subscribeOwnerProfile() {
  return () => {};
}

type NavItem = {
  href: string;
  label: string;
  labelEn: string;
  hint: string;
  hintEn: string;
  icon: (props: { className?: string }) => ReactNode;
  isActive: (pathname: string) => boolean;
  badge?: NavBadge;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    labelEn: "Dashboard",
    hint: "Ringkasan & proyeksi",
    hintEn: "Overview & forecast",
    icon: HomeIcon,
    isActive: (pathname) => pathname === "/dashboard",
  },
  {
    href: "/pesanan",
    label: "Pesanan PO",
    labelEn: "PO Orders",
    hint: "Input, progres & riwayat",
    hintEn: "Create, track & history",
    icon: ClipboardListIcon,
    isActive: (pathname) =>
      pathname.startsWith("/pesanan") ||
      pathname.startsWith("/pelacakan") ||
      pathname.startsWith("/riwayat"),
    badge: "orders",
  },
  {
    href: "/batch",
    label: "Form & Batch",
    labelEn: "Forms & Batches",
    hint: "Periode & form publik",
    hintEn: "Period & public forms",
    icon: SparklesIcon,
    isActive: (pathname) =>
      pathname.startsWith("/batch") || pathname === "/form",
  },
  {
    href: "/prediksi",
    label: "Prediksi",
    labelEn: "Forecast",
    hint: "Analitik & prediksi",
    hintEn: "Analytics & forecast",
    icon: SparklesIcon,
    isActive: (pathname) => pathname.startsWith("/prediksi"),
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    labelEn: "Settings",
    hint: "Profil & sistem",
    hintEn: "Profile & system",
    icon: SettingsIcon,
    isActive: (pathname) => pathname.startsWith("/pengaturan"),
  },
];

type SidebarContentProps = {
  pathname: string;
  locale: Locale;
  activeOrdersCount: number;
  alertsCount: number;
  collapsed: boolean;
  onNavigate: () => void;
  onLogout: () => void;
  onToggleCollapsed?: () => void;
};

function SidebarContent({
  pathname,
  locale,
  activeOrdersCount,
  alertsCount,
  collapsed,
  onNavigate,
  onLogout,
  onToggleCollapsed,
}: SidebarContentProps) {
  const owner = useSyncExternalStore(
    subscribeOwnerProfile,
    getOwnerProfileSnapshot,
    () => DEFAULT_OWNER_PROFILE,
  );

  function badgeValue(kind?: NavBadge): number {
    if (kind === "orders") return activeOrdersCount;
    if (kind === "alerts") return alertsCount;
    return 0;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div
        className={`flex items-center gap-2 pt-5 ${
          collapsed ? "px-3" : "px-4"
        }`}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          title={collapsed ? "KriyaTrack" : undefined}
          aria-label={collapsed ? "KriyaTrack — Dashboard" : undefined}
          className={`flex min-w-0 items-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60 ${
            collapsed ? "justify-center gap-0" : "gap-3"
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/90 p-0.5 ring-1 ring-white/20">
            <Image
              src="/kriyatrack-k-logo-nobg.png"
              alt="KriyaTrack"
              width={30}
              height={30}
              className="h-8 w-8 object-contain"
            />
          </span>
          <span
            className={`overflow-hidden transition-all duration-300 ease-in-out ${
              collapsed
                ? "ml-0 max-w-0 opacity-0"
                : "max-w-[160px] opacity-100"
            }`}
          >
            <span className="block whitespace-nowrap text-base font-bold tracking-tight text-white">
              KriyaTrack
            </span>
            <span className="block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.22em] text-white/45">
              {tr(locale, "Manajemen PO", "PO Management")}
            </span>
          </span>
        </Link>

        {!collapsed && onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={tr(locale, "Ciutkan sidebar", "Collapse sidebar")}
            title={tr(locale, "Ciutkan sidebar", "Collapse sidebar")}
            className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
          >
            <PanelLeftCloseIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={tr(locale, "Buka sidebar", "Expand sidebar")}
          title={tr(locale, "Buka sidebar", "Expand sidebar")}
          className="mx-3 mt-3 flex h-8 items-center justify-center rounded-lg bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
        >
          <PanelLeftOpenIcon className="h-4 w-4" />
        </button>
      )}

      <nav
        aria-label={tr(locale, "Menu utama", "Main menu")}
        className={`mt-6 ${collapsed ? "px-2" : "px-3"}`}
      >
        {!collapsed && (
          <p className="px-3 pb-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/40">
            {tr(locale, "Menu utama", "Main menu")}
          </p>
        )}
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            const Icon = item.icon;
            const badge = badgeValue(item.badge);
            const label = locale === "en" ? item.labelEn : item.label;
            const hint = locale === "en" ? item.hintEn : item.hint;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? label : undefined}
                  title={collapsed ? label : undefined}
                  className={`group relative flex items-center rounded-xl text-sm transition ${
                    collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2.5"
                  } ${
                    active
                      ? "bg-white/10 font-semibold text-white ring-1 ring-white/10"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-terracotta" />
                  )}

                  <span className="relative shrink-0">
                    <Icon
                      className={`h-[18px] w-[18px] ${
                        active ? "text-cream" : "text-white/50"
                      }`}
                    />
                    {collapsed && badge > 0 && (
                      <span
                        className={`absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-0.5 text-[8px] font-bold text-white ${
                          item.badge === "alerts" ? "bg-red-500" : "bg-terracotta"
                        }`}
                      >
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </span>

                  <span
                    className={`min-w-0 overflow-hidden transition-all duration-300 ease-in-out ${
                      collapsed
                        ? "ml-0 max-w-0 opacity-0"
                        : "ml-3 max-w-[180px] opacity-100"
                    }`}
                  >
                    <span className="block whitespace-nowrap leading-tight">
                      {label}
                    </span>
                    <span
                      className={`block whitespace-nowrap text-[10px] leading-tight ${
                        active ? "text-white/55" : "text-white/35"
                      }`}
                    >
                      {hint}
                    </span>
                  </span>

                  {!collapsed && badge > 0 && (
                    <span
                      className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        item.badge === "alerts"
                          ? "bg-red-500/20 text-red-200"
                          : "bg-cream/15 text-cream"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto">
        <div
          className={`border-t border-white/10 py-3.5 ${
            collapsed ? "px-2" : "px-4"
          }`}
        >
          <div
            className={`flex items-center ${
              collapsed ? "flex-col gap-2" : "gap-2.5"
            }`}
          >
            <span
              title={`${owner.name} — ${owner.email}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-forest shadow-sm"
            >
              <MailIcon className="h-4 w-4" />
            </span>

            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/40">
                  {tr(locale, "Akun Pemilik (Gmail)", "Owner Account (Gmail)")}
                </p>
                <p className="truncate text-[11px] font-semibold text-white">
                  {owner.name}
                </p>
                <p className="truncate text-[9px] text-white/45">
                  {owner.email}
                </p>
              </div>
            )}

            <div className={`flex items-center gap-1 ${collapsed ? "flex-col" : "ml-auto"}`}>
              <button
                type="button"
                onClick={() => setLocale(locale === "id" ? "en" : "id")}
                title={tr(locale, "Ganti ke English", "Switch to Indonesian")}
                aria-label={tr(locale, "Ganti bahasa", "Switch language")}
                className="flex h-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-2 text-[10px] font-bold text-cream transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
              >
                {locale.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={onLogout}
                title={tr(locale, "Keluar", "Sign out")}
                aria-label={tr(locale, "Keluar dari akun", "Sign out")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
              >
                <LogoutIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const theme = useTheme();
  const {
    orders,
    storageWarning,
    dismissStorageWarning,
  } = useOrders();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot,
  );

  const activeOrdersCount = useMemo(
    () => orders.filter((order) => !isCompletedOrder(order)).length,
    [orders],
  );

  const alerts = useMemo(() => buildOrderAlerts(orders), [orders]);
  const alertsCount = alerts.length;

  const activeNav = NAV_ITEMS.find((item) => item.isActive(pathname));
  const headerTitle = activeNav
    ? locale === "en"
      ? activeNav.labelEn
      : activeNav.label
    : "Dashboard";

  useEffect(() => {
    if (!menuOpen && !notifOpen) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen, notifOpen]);

  function handleLogout() {
    endSession();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F4F0E8] lg:flex">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden bg-forest text-white transition-[width] duration-300 ease-in-out print:hidden lg:flex ${
          collapsed ? "w-[76px]" : "w-[264px]"
        }`}
      >
        <SidebarContent
          pathname={pathname}
          locale={locale}
          activeOrdersCount={activeOrdersCount}
          alertsCount={alertsCount}
          collapsed={collapsed}
          onNavigate={() => undefined}
          onLogout={handleLogout}
          onToggleCollapsed={toggleSidebar}
        />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 hidden h-12 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white/95 px-6 backdrop-blur print:hidden dark:border-zinc-800 dark:bg-[#141c24]/95 lg:flex xl:px-8">
          <div className="flex min-w-0 items-center gap-2 text-[11px]">
            <span className="font-semibold text-forest dark:text-zinc-100">KriyaTrack</span>
            <span className="text-zinc-300 dark:text-zinc-600">/</span>
            <span className="truncate text-zinc-500 dark:text-zinc-400">{headerTitle}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-medium text-forest/70 dark:bg-[#1d2833] dark:text-zinc-300">
              {tr(
                locale,
                `${activeOrdersCount} PO aktif`,
                `${activeOrdersCount} active POs`,
              )}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? tr(locale, "Mode terang", "Light mode") : tr(locale, "Mode gelap", "Dark mode")}
              title={theme === "dark" ? tr(locale, "Mode terang", "Light mode") : tr(locale, "Mode gelap", "Dark mode")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-forest transition hover:border-forest/30 hover:bg-cream/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-200"
            >
              {theme === "dark" ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path strokeLinecap="round" d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55" /></svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 109.8 9.8z" /></svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={tr(
                locale,
                `Buka Notifikasi${alertsCount > 0 ? ` (${alertsCount})` : ""}`,
                `Open notifications${alertsCount > 0 ? ` (${alertsCount})` : ""}`,
              )}
              aria-expanded={notifOpen}
              title={tr(locale, "Notifikasi", "Notifications")}
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-forest transition hover:border-forest/30 hover:bg-cream/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-200"
            >
              <BellIcon className="h-4 w-4" />
              {alertsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[9px] font-bold text-white ring-2 ring-white">
                  {alertsCount > 9 ? "9+" : alertsCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-forest px-4 py-3 text-white print:hidden lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/90 p-0.5 ring-1 ring-white/20">
              <Image
                src="/kriyatrack-k-logo-nobg.png"
                alt="KriyaTrack"
                width={22}
                height={22}
                className="h-7 w-7 object-contain"
              />
            </span>
            <span className="text-sm font-bold tracking-tight">KriyaTrack</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "id" ? "en" : "id")}
              aria-label={tr(locale, "Ganti bahasa", "Switch language")}
              className="flex h-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 px-2 text-[10px] font-bold text-cream transition hover:bg-white/20"
            >
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? tr(locale, "Mode terang", "Light mode") : tr(locale, "Mode gelap", "Dark mode")}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/15"
            >
              {theme === "dark" ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path strokeLinecap="round" d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55" /></svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 109.8 9.8z" /></svg>
              )}
            </button>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/70">
              {tr(
                locale,
                `${activeOrdersCount} PO aktif`,
                `${activeOrdersCount} active POs`,
              )}
            </span>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={tr(
                locale,
                `Buka Notifikasi${alertsCount > 0 ? ` (${alertsCount})` : ""}`,
                `Open notifications${alertsCount > 0 ? ` (${alertsCount})` : ""}`,
              )}
              aria-expanded={notifOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/15"
            >
              <BellIcon className="h-5 w-5" />
              {alertsCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[9px] font-bold text-white ring-2 ring-forest">
                  {alertsCount > 9 ? "9+" : alertsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={tr(locale, "Buka menu navigasi", "Open navigation menu")}
              aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/15"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex min-w-0 flex-1 flex-col bg-[#FAFAF8] dark:bg-[#111922]">
          <div className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {storageWarning ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900">
                <AlertIcon className="h-4 w-4 shrink-0 text-amber-600" />
                <p className="flex-1">
                  <strong className="font-semibold">
                    {tr(
                      locale,
                      "Penyimpanan browser hampir penuh.",
                      "Browser storage is almost full.",
                    )}
                  </strong>{" "}
                  {tr(
                    locale,
                    "Pesanan terbaru tetap tampil, tetapi perubahan bisa hilang setelah halaman dimuat ulang. Hapus pesanan lama atau bukti pembayaran yang sudah diverifikasi.",
                    "Recent orders remain visible, but changes may be lost after the page reloads. Delete old orders or payment proofs that have already been verified.",
                  )}
                </p>
                <button
                  type="button"
                  onClick={dismissStorageWarning}
                  aria-label={tr(
                    locale,
                    "Tutup peringatan penyimpanan",
                    "Dismiss storage warning",
                  )}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-amber-700 transition hover:bg-amber-100"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
            {children}
          </div>
          <footer className="border-t border-zinc-200/80 bg-white/60 px-4 py-3.5 dark:border-zinc-800 dark:bg-[#141c24]/60 sm:px-6 lg:px-8 print:hidden">
            <div className="flex flex-col items-center justify-between gap-1 text-center text-[10px] text-zinc-500 dark:text-zinc-400 sm:flex-row sm:text-left">
              <p>
                © 2026 chiessewby •{" "}
                <span className="font-semibold text-forest dark:text-zinc-200">
                  KriyaTrack
                </span>{" "}
                — {tr(locale, "Manajemen Pre-Order", "Pre-Order Management")}
              </p>
              <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden="true" />
                {tr(locale, "Sistem internal", "Internal system")}
              </p>
            </div>
          </footer>
        </main>
      </div>

      {notifOpen && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label={tr(locale, "Tutup notifikasi", "Close notifications")}
            onClick={() => setNotifOpen(false)}
            className="absolute inset-0 bg-transparent"
          />
          <aside
            role="dialog"
            aria-modal="false"
            aria-label={tr(locale, "Notifikasi", "Notifications")}
            className="absolute right-3 top-14 flex max-h-[70vh] w-[340px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#141c24] sm:right-4 lg:top-14"
          >
            <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <div>
                <p className="text-sm font-semibold text-forest dark:text-zinc-100">{tr(locale, "Notifikasi", "Notifications")}</p>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {alertsCount > 0
                    ? tr(locale, `${alertsCount} alert perlu perhatian`, `${alertsCount} alerts need attention`)
                    : tr(locale, "Tidak ada alert saat ini", "No alerts right now")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label={tr(locale, "Tutup", "Close")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {alerts.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                  {tr(locale, "Semua pesanan aman. Tidak ada notifikasi yang perlu ditindaklanjuti.", "All orders look good. No notifications need action.")}
                </div>
              ) : (
                <ul className="space-y-2">
                  {alerts.map((alert) => (
                    <li key={alert.id}>
                      <Link
                        href={alert.actionHref}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl border border-zinc-200 bg-white px-3 py-2.5 transition hover:border-forest/25 hover:bg-cream/30 dark:border-zinc-800 dark:bg-[#18212b] dark:hover:bg-[#1d2833]"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${alert.severity === "critical" ? "bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-300" : alert.severity === "warning" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"}`}>
                            <AlertIcon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-100">{alert.title}</p>
                            <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">{alert.description}</p>
                            <p className="mt-1 font-mono text-[9px] text-zinc-400 dark:text-zinc-500">{alert.orderCode} · {alert.customerName}</p>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
              <Link
                href="/alert"
                onClick={() => setNotifOpen(false)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-700 transition hover:border-forest/25 hover:text-forest dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-200 dark:hover:text-white"
              >
                {tr(locale, "Buka halaman notifikasi", "Open notifications page")}
              </Link>
            </div>
          </aside>
        </div>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={tr(locale, "Tutup menu navigasi", "Close navigation menu")}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tr(locale, "Navigasi KriyaTrack", "KriyaTrack navigation")}
            className="relative flex h-full w-[280px] max-w-[82vw] flex-col bg-forest text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label={tr(locale, "Tutup menu", "Close menu")}
              className="absolute right-3 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
            <SidebarContent
              pathname={pathname}
              locale={locale}
              activeOrdersCount={activeOrdersCount}
              alertsCount={alertsCount}
              collapsed={false}
              onNavigate={() => setMenuOpen(false)}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}
    </div>
  );
}



