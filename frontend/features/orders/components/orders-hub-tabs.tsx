"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/shared/lib/i18n";

/**
 * Tab navigasi Pesanan PO. Semua halaman turunan tetap diraih lewat satu menu
 * sidebar "Pesanan PO": daftar, input baru, progres & pelunasan, dan riwayat.
 */
export function OrdersHubTabs() {
  const pathname = usePathname();
  const locale = useLocale();

  const tabs = [
    {
      href: "/pesanan",
      label: "Semua pesanan",
      labelEn: "All orders",
      active: pathname === "/pesanan",
    },
    {
      href: "/pesanan/baru",
      label: "Input baru",
      labelEn: "New order",
      active: pathname === "/pesanan/baru",
    },
    {
      href: "/pelacakan",
      label: "Progres & pelunasan",
      labelEn: "Progress & payment",
      active:
        pathname === "/pelacakan" || pathname.startsWith("/pelacakan/"),
    },
    {
      href: "/riwayat",
      label: "Riwayat selesai",
      labelEn: "Completed",
      active: pathname === "/riwayat",
    },
    {
      href: "/riwayat/dihapus",
      label: "Riwayat dihapus",
      labelEn: "Deleted",
      active: pathname === "/riwayat/dihapus",
    },
  ];

  return (
    <div
      role="tablist"
      aria-label={locale === "en" ? "PO order sections" : "Bagian Pesanan PO"}
      className="mb-4 flex flex-wrap gap-1 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-1 shadow-[0_1px_2px_rgba(16,24,20,0.04)]"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          role="tab"
          aria-selected={tab.active}
          className={`inline-flex h-8 items-center justify-center rounded-lg px-3 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20 ${
            tab.active
              ? "bg-forest dark:bg-[#3d566b] text-white shadow-sm"
              : "text-zinc-500 dark:text-zinc-400 hover:bg-cream/60 hover:text-forest dark:hover:text-white"
          }`}
        >
          {locale === "en" ? tab.labelEn : tab.label}
        </Link>
      ))}
    </div>
  );
}
