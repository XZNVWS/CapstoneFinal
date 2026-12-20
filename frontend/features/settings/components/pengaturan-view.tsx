"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { setLocale, tr, useLocale } from "@/shared/lib/i18n";
import { SESSION_LABEL, SESSION_LABEL_EN } from "@/features/orders/lib/orders";
import { getOwnerProfile } from "@/features/auth/lib/owner";
import { endSession } from "@/features/auth/lib/session";
import {
  BellIcon,
  CheckIcon,
  ExternalLinkIcon,
  LogoutIcon,
  MailIcon,
  SettingsIcon,
  SparklesIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";

function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
          {icon}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">{title}</h2>
          <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">{description}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 py-2 last:border-b-0">
      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="max-w-[65%] truncate text-right text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
        {value}
      </span>
    </div>
  );
}

export function PengaturanView() {
  const owner = getOwnerProfile();
  const locale = useLocale();
  const router = useRouter();
  const { orders } = useOrders();

  function handleLogout() {
    endSession();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "KriyaTrack • Preferensi aplikasi", "KriyaTrack • App preferences")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Pengaturan", "Settings")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Profil pemilik, manajemen akun, dan konfigurasi sistem KriyaTrack.",
              "Owner profile, account management, and KriyaTrack system configuration.",
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <SectionCard
          icon={<MailIcon className="h-4 w-4" />}
          title={tr(locale, "Profil pemilik", "Owner profile")}
          description={tr(
            locale,
            "Identitas yang tampil pada akun internal.",
            "Identity shown on the internal account.",
          )}
        >
          <div className="flex items-center gap-3 rounded-xl bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 p-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest dark:bg-[#3d566b] text-sm font-bold text-white">
              {owner.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-forest dark:text-zinc-100">
                {owner.name}
              </p>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {owner.role} • {owner.business}
              </p>
            </div>
          </div>
          <div className="mt-2">
            <InfoRow label={tr(locale, "Email", "Email")} value={owner.email} />
            <InfoRow
              label={tr(locale, "Bisnis", "Business")}
              value={owner.business}
            />
            <InfoRow
              label={tr(locale, "Peran", "Role")}
              value={owner.role}
            />
          </div>
        </SectionCard>

        <SectionCard
          icon={<CheckIcon className="h-4 w-4" />}
          title={tr(locale, "Manajemen akun", "Account management")}
          description={tr(
            locale,
            "Sesi login dan preferensi tampilan.",
            "Login session and display preferences.",
          )}
        >
          <InfoRow
            label={tr(locale, "Status sesi", "Session status")}
            value={tr(locale, "Masuk sebagai pemilik", "Signed in as owner")}
          />
          <InfoRow
            label={tr(locale, "Email akun", "Account email")}
            value={owner.email}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "id" ? "en" : "id")}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20"
            >
              <SettingsIcon className="h-3.5 w-3.5" />
              {tr(locale, "Ganti bahasa", "Switch language")} ({locale.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-terracotta px-3 text-[11px] font-semibold text-white transition hover:bg-terracotta/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/30"
            >
              <LogoutIcon className="h-3.5 w-3.5" />
              {tr(locale, "Keluar akun", "Sign out")}
            </button>
          </div>
        </SectionCard>

        <SectionCard
          icon={<SettingsIcon className="h-4 w-4" />}
          title={tr(locale, "Konfigurasi sistem", "System configuration")}
          description={tr(
            locale,
            "Rentang data, notifikasi, dan penyimpanan data.",
            "Data range, notifications, and local storage.",
          )}
        >
          <InfoRow label={tr(locale, "Sesi aktif", "Active session")} value={tr(locale, SESSION_LABEL, SESSION_LABEL_EN)} />
          <InfoRow
            label={tr(locale, "Pesanan tercatat", "Recorded orders")}
            value={tr(
              locale,
              `${orders.length} pesanan`,
              `${orders.length} ${orders.length === 1 ? "order" : "orders"}`,
            )}
          />
          <InfoRow
            label={tr(locale, "Penyimpanan data", "Data storage")}
            value={tr(locale, "Server (backend)", "Server (backend)")}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/alert"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
            >
              <BellIcon className="h-3.5 w-3.5" />
              {tr(locale, "Pusat notifikasi", "Notifications")}
            </Link>
            <Link
              href="/batch"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
            >
              <SparklesIcon className="h-3.5 w-3.5" />
              {tr(locale, "Form & Batch", "Forms & Batches")}
            </Link>
            <Link
              href="/form"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
            >
              <ExternalLinkIcon className="h-3.5 w-3.5" />
              {tr(locale, "Form publik", "Public form")}
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          icon={<SparklesIcon className="h-4 w-4" />}
          title={tr(locale, "Asisten Analitik AI", "AI Analytics Assistant")}
          description={tr(
            locale,
            "Tersedia di semua halaman lewat tombol melayang.",
            "Available on every page via the floating button.",
          )}
        >
          <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
            {tr(
              locale,
              "Buka gelembung AI di pojok kanan bawah untuk bertanya tentang omzet, tagihan tertunggak, prioritas produksi, kuota form, dan periode batch. Riwayat percakapan tetap tersimpan saat berpindah halaman.",
              "Open the AI bubble in the bottom-right corner to ask about revenue, overdue bills, production priorities, form quotas, and batch periods. Chat history persists across pages.",
            )}
          </p>
        </SectionCard>
      </div>
    </div>
  );
}



