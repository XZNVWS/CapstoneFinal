"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { exportOrdersCsv } from "@/features/orders/lib/csv";
import { filterCompletedOrders } from "@/features/orders/lib/filters";
import {
  formatCurrency,
  formatDate,
  formatShortDate,
  formatTime,
  initials,
} from "@/shared/lib/format";
import { tr, useLocale } from "@/shared/lib/i18n";
import { completedAt, orderTotal } from "@/features/orders/lib/orders";
import type { Order } from "@/shared/types";
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  HistoryIcon,
  SearchIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { OrdersHubTabs } from "@/features/orders/components/orders-hub-tabs";
import { Pagination } from "@/shared/components/pagination";
import { StatusPill } from "@/features/orders/components/status-pill";

const PAGE_SIZE = 8;

function SummaryCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-3.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-1 text-base font-bold tracking-tight sm:text-lg ${
          accent ? "text-forest dark:text-zinc-100" : "text-zinc-800 dark:text-zinc-200"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">{hint}</p>
    </div>
  );
}

function HistoryRow({ order }: { order: Order }) {
  const locale = useLocale();
  const finished = completedAt(order);
  const total = orderTotal(order);
  const detailHref = `/pelacakan/${order.id}`;

  return (
    <tr className="group transition-colors hover:bg-[#F4F0E8/70] dark:hover:bg-[#1d2833]">
      <td className="whitespace-nowrap px-3 py-2.5">
        <Link
          href={detailHref}
          className="font-mono text-[11px] font-semibold text-forest dark:text-zinc-100 hover:underline"
        >
          {order.code}
        </Link>
      </td>

      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-400">
            {initials(order.customerName)}
          </span>
          <div className="min-w-0">
            <p className="max-w-[150px] truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100 xl:max-w-[240px]">
              {order.customerName}
            </p>
            <p className="max-w-[150px] truncate text-[10px] text-zinc-400 dark:text-zinc-500 xl:max-w-[240px]">
              {order.contact}
            </p>
          </div>
        </div>
      </td>

      <td className="px-3 py-2.5">
        <p className="max-w-[190px] truncate text-xs font-medium text-zinc-800 dark:text-zinc-200 xl:max-w-[300px]">
          {order.product}
        </p>
        <p className="max-w-[190px] truncate text-[10px] text-zinc-400 dark:text-zinc-500 xl:max-w-[300px]">
          {order.variant || "—"}
        </p>
      </td>

      <td className="whitespace-nowrap px-3 py-2.5">
        <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
          {formatDate(finished, locale)}
        </p>
        <p className="text-[10px] text-zinc-400 dark:text-zinc-500">{formatTime(finished, locale)} WIB</p>
      </td>

      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
          {formatCurrency(total)}
        </p>
        <p className="text-[10px] text-emerald-600">{tr(locale, "Lunas", "Paid")}</p>
      </td>

      <td className="px-3 py-2.5">
        <StatusPill status={order.status} />
      </td>

      <td className="px-3 py-2.5 text-right">
        <Link
          href={detailHref}
          aria-label={tr(
            locale,
            `Lihat detail riwayat ${order.code} milik ${order.customerName}`,
            `View history details ${order.code} for ${order.customerName}`,
          )}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white group-hover:border-forest/20"
        >
          Detail
          <ChevronRightIcon className="h-3 w-3" />
        </Link>
      </td>
    </tr>
  );
}

export function HistoryListView() {
  const locale = useLocale();
  const { orders } = useOrders();
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);

  const completed = useMemo(
    () => orders.filter((order) => order.status === "Selesai"),
    [orders],
  );

  const filters = useMemo(
    () => ({
      status: "Selesai" as const,
      query,
      dateRange: { from, to },
      sort: "newest" as const,
    }),
    [query, from, to],
  );

  const filtered = useMemo(
    () => filterCompletedOrders(completed, filters),
    [completed, filters],
  );

  const stats = useMemo(() => {
    const revenue = completed.reduce(
      (sum, order) => sum + orderTotal(order),
      0,
    );
    const latest = [...completed].sort(
      (a, b) =>
        new Date(completedAt(b)).getTime() -
        new Date(completedAt(a)).getTime(),
    )[0];

    return {
      count: completed.length,
      revenue,
      average: completed.length > 0 ? Math.round(revenue / completed.length) : 0,
      latest: latest ? formatShortDate(completedAt(latest), locale) : "—",
    };
  }, [completed, locale]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  const filterActive = query.trim().length > 0 || from.length > 0 || to.length > 0;

  function resetFilters() {
    setQuery("");
    setFrom("");
    setTo("");
    setPage(0);
  }

  return (
    <div>
      <OrdersHubTabs />

      <Link
        href="/pesanan"
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 transition hover:text-forest dark:hover:text-white"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {tr(locale, "Kembali ke Pesanan PO", "Back to PO Orders")}
      </Link>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "Menu Riwayat", "History")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Riwayat Pesanan", "Order History")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Arsip pesanan yang sudah selesai dan diserahkan ke pelanggan, terpisah dari daftar pesanan aktif.",
              "Archive of completed orders delivered to customers, separate from active orders.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportOrdersCsv(filtered, "kriyatrack-riwayat.csv")}
            disabled={filtered.length === 0}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3.5 text-sm font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <DownloadIcon className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <SummaryCard
          label={tr(locale, "Pesanan selesai", "Completed orders")}
          value={String(stats.count)}
          hint={tr(locale, "Sudah diarsipkan", "Archived")}
          accent
        />
        <SummaryCard
          label={tr(locale, "Omzet selesai", "Completed revenue")}
          value={formatCurrency(stats.revenue)}
          hint={tr(locale, "Total nilai pesanan selesai", "Total value of completed orders")}
        />
        <SummaryCard
          label={tr(locale, "Rata-rata nilai", "Average value")}
          value={formatCurrency(stats.average)}
          hint={tr(locale, "Per pesanan selesai", "Per completed order")}
        />
        <SummaryCard
          label={tr(locale, "Terakhir selesai", "Latest completed")}
          value={stats.latest}
          hint={tr(locale, "Pesanan terbaru di riwayat", "Most recent in history")}
        />
      </div>

      <div className="mt-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-3.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="history-search"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Cari riwayat", "Search history")}
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                id="history-search"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder={tr(
                  locale,
                  "Nama, produk, atau kode PO...",
                  "Name, product, or PO code...",
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] pl-9 pr-9 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setPage(0);
                  }}
                  aria-label={tr(
                    locale,
                    "Hapus pencarian riwayat",
                    "Clear history search",
                  )}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#1d2833] hover:text-zinc-600"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="w-full sm:w-52">
            <label
              htmlFor="history-from"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Selesai dari tanggal", "Completed from date")}
            </label>
            <input
              id="history-from"
              type="datetime-local"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(0);
              }}
              className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-[11px] text-zinc-700 dark:text-zinc-300 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
            />
          </div>

          <div className="w-full sm:w-52">
            <label
              htmlFor="history-to"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Sampai tanggal", "Until date")}
            </label>
            <input
              id="history-to"
              type="datetime-local"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(0);
              }}
              className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-[11px] text-zinc-700 dark:text-zinc-300 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!filterActive}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
          {tr(locale, "Menampilkan", "Showing")}{" "}
          <span className="font-semibold text-zinc-600 dark:text-zinc-400">{filtered.length}</span>{" "}
          {tr(
            locale,
            `dari ${completed.length} pesanan selesai`,
            `of ${completed.length} completed orders`,
          )}
        </p>
        <Link
          href="/pesanan"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest dark:text-zinc-100 underline-offset-2 hover:underline"
        >
          {tr(locale, "Lihat pesanan aktif", "View active orders")}
          <ChevronRightIcon className="h-3 w-3" />
        </Link>
      </div>

      <div className="mt-2 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] shadow-[0_1px_2px_rgba(16,24,20,0.04)]">
        {rows.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left">
                <caption className="sr-only">
                  {tr(
                    locale,
                    "Riwayat pesanan KriyaTrack yang sudah selesai",
                    "KriyaTrack completed order history",
                  )}
                </caption>
                <thead>
                  <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 text-[10px] uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Kode PO", "PO Code")}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Pelanggan", "Customer")}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Produk", "Product")}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Selesai pada", "Completed on")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold"
                    >
                      {tr(locale, "Total", "Total")}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Status", "Status")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold"
                    >
                      {tr(locale, "Aksi", "Action")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {rows.map((order) => (
                    <HistoryRow key={order.id} order={order} />
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={safePage}
              pageCount={pageCount}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
              itemLabel={tr(locale, "pesanan selesai", "completed orders")}
            />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
              <HistoryIcon className="h-5 w-5" />
            </span>
            <p className="mt-4 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {tr(locale, "Belum ada riwayat yang cocok", "No matching history yet")}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {filterActive
                ? tr(
                    locale,
                    "Tidak ada pesanan selesai pada periode atau kata kunci ini. Coba reset filter.",
                    "No completed orders in this period or with this keyword. Try resetting the filters.",
                  )
                : tr(
                    locale,
                    "Pesanan akan muncul di sini setelah ditandai Selesai pada halaman pelacakan.",
                    "Orders will appear here after being marked Completed on the tracking page.",
                  )}
            </p>
            {filterActive ? (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
              >
                {tr(locale, "Tampilkan semua riwayat", "Show all history")}
              </button>
            ) : (
              <Link
                href="/pelacakan"
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
              >
                {tr(locale, "Buka pelacakan status", "Open status tracking")}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
