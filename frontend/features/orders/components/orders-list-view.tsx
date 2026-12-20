"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { exportOrdersCsv } from "@/features/orders/lib/csv";
import {
  countByStatus,
  filterOrders,
  hasActiveFilter,
  SORT_OPTIONS,
} from "@/features/orders/lib/filters";
import { formatCurrency, formatDate, formatTime, initials } from "@/shared/lib/format";
import { statusLabel, tr, useLocale } from "@/shared/lib/i18n";
import {
  isCompletedOrder,
  orderTotal,
  remainingBalance,
  SESSION_LABEL,
  SESSION_LABEL_EN,
} from "@/features/orders/lib/orders";
import {
  ACTIVE_STATUSES,
  type Order,
  type OrderSortKey,
  type OrderStatusFilter,
} from "@/shared/types";
import {
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlusIcon,
  SearchIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { OrdersHubTabs } from "@/features/orders/components/orders-hub-tabs";
import { Pagination } from "@/shared/components/pagination";
import { StatusPill } from "@/features/orders/components/status-pill";

const PAGE_SIZE = 8;

const STATUS_FILTERS: readonly OrderStatusFilter[] = [
  "Semua",
  ...ACTIVE_STATUSES,
];

const SORT_LABELS_EN: Record<OrderSortKey, string> = {
  newest: "Newest",
  oldest: "Oldest",
  "value-desc": "Highest value",
  "value-asc": "Lowest value",
};

function StatCard({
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
          accent ? "text-terracotta" : "text-forest dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">{hint}</p>
    </div>
  );
}

function OrderRow({ order }: { order: Order }) {
  const locale = useLocale();
  const total = orderTotal(order);
  const remaining = remainingBalance(order);
  const paidPct =
    total > 0 ? Math.min(Math.round((order.dp / total) * 100), 100) : 0;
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
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream dark:bg-[#243241] text-[10px] font-bold text-forest dark:text-zinc-100">
            {initials(order.customerName)}
          </span>
          <div className="min-w-0">
            <p className="max-w-[150px] truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100 xl:max-w-[240px]">
              {order.customerName}
            </p>
            <p className="max-w-[150px] truncate text-[10px] text-zinc-400 dark:text-zinc-500 xl:max-w-[240px]">
              {order.contact}
            </p>
            {order.dp === 0 && order.proofImage && (
              <span className="mt-0.5 inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:text-amber-200">
                {tr(locale, "Verifikasi DP", "Verify DP")}
              </span>
            )}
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
        {order.batch && (
          <p className="max-w-[190px] truncate text-[9px] font-semibold text-terracotta xl:max-w-[300px]">
            {order.batch.title}
          </p>
        )}
      </td>

      <td className="whitespace-nowrap px-3 py-2.5">
        <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
          {formatDate(order.createdAt, locale)}
        </p>
        <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
          {formatTime(order.createdAt, locale)} WIB
        </p>
      </td>

      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
          {formatCurrency(total)}
        </p>
        <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
          {tr(locale, `${paidPct}% terbayar`, `${paidPct}% paid`)}
        </p>
      </td>

      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <p
          className={`text-[11px] font-semibold ${
            remaining === 0 ? "text-emerald-700 dark:text-emerald-300" : "text-terracotta"
          }`}
        >
          {remaining === 0 ? tr(locale, "Lunas", "Paid") : formatCurrency(remaining)}
        </p>
      </td>

      <td className="px-3 py-2.5">
        <StatusPill status={order.status} />
      </td>

      <td className="px-3 py-2.5 text-right">
        <Link
          href={detailHref}
          aria-label={tr(
            locale,
            `Lihat detail pesanan ${order.code} milik ${order.customerName}`,
            `View order details ${order.code} for ${order.customerName}`,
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

export function OrdersListView() {
  const locale = useLocale();
  const { orders } = useOrders();
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("Semua");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<OrderSortKey>("newest");
  const [page, setPage] = useState(0);

  const activeOrders = useMemo(
    () => orders.filter((order) => !isCompletedOrder(order)),
    [orders],
  );

  const completedCount = useMemo(
    () => orders.filter((order) => isCompletedOrder(order)).length,
    [orders],
  );

  const stats = useMemo(() => {
    return {
      active: activeOrders.filter((order) => order.status !== "Siap Kirim")
        .length,
      totalValue: activeOrders.reduce(
        (sum, order) => sum + orderTotal(order),
        0,
      ),
      outstanding: activeOrders.reduce(
        (sum, order) => sum + remainingBalance(order),
        0,
      ),
      ready: activeOrders.filter((order) => order.status === "Siap Kirim")
        .length,
    };
  }, [activeOrders]);

  const counts = useMemo(() => countByStatus(activeOrders), [activeOrders]);

  const filters = useMemo(
    () => ({
      status: statusFilter,
      query,
      dateRange: { from, to },
      sort,
    }),
    [statusFilter, query, from, to, sort],
  );

  const filtered = useMemo(
    () => filterOrders(activeOrders, filters),
    [activeOrders, filters],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  const filterActive = hasActiveFilter(filters);

  function resetFilters() {
    setStatusFilter("Semua");
    setQuery("");
    setFrom("");
    setTo("");
    setSort("newest");
    setPage(0);
  }

  return (
    <div>
      <OrdersHubTabs />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "KriyaTrack • Sesi Open PO", "KriyaTrack • Open PO Session")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Pesanan PO", "PO Orders")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              `Daftar pesanan aktif pada ${tr(locale, SESSION_LABEL, SESSION_LABEL_EN)} dalam satu tabel ringkas.`,
              `Active orders for ${tr(locale, SESSION_LABEL, SESSION_LABEL_EN)} in one structured table.`,
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportOrdersCsv(filtered, "kriyatrack-pesanan.csv")}
            disabled={filtered.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3.5 text-sm font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
          >
            <DownloadIcon className="h-4 w-4" />
            Export CSV
          </button>
          <Link
            href="/form"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3.5 text-sm font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
          >
            <ExternalLinkIcon className="h-4 w-4" />
            {tr(locale, "Form publik", "Public form")}
          </Link>
          <Link
            href="/pesanan/baru"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-forest dark:bg-[#3d566b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-700 dark:hover:bg-[#4a6580] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
          >
            <PlusIcon className="h-4 w-4" />
            {tr(locale, "Tambah manual", "Add order")}
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard
          label={tr(locale, "PO aktif", "Active POs")}
          value={String(stats.active)}
          hint={tr(locale, "Belum siap kirim", "Not ready to ship")}
        />
        <StatCard
          label={tr(locale, "Nilai PO", "PO Value")}
          value={formatCurrency(stats.totalValue)}
          hint={tr(
            locale,
            `${activeOrders.length} pesanan berjalan`,
            `${activeOrders.length} ongoing orders`,
          )}
        />
        <StatCard
          label={tr(locale, "Sisa tagihan", "Outstanding")}
          value={formatCurrency(stats.outstanding)}
          hint={tr(locale, "Total pelunasan berjalan", "Total balance due")}
          accent
        />
        <StatCard
          label={tr(locale, "Siap kirim", "Ready to ship")}
          value={String(stats.ready)}
          hint={tr(locale, "Sudah lunas", "Fully paid")}
        />
      </div>

      <div className="mt-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-3.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[200px] flex-1">
              <label
              htmlFor="order-search"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Cari pesanan", "Search orders")}
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                id="order-search"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder={tr(
                  locale,
                  "Nama, produk, kode PO, atau kontak...",
                  "Name, product, PO code, or contact...",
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
                  aria-label={tr(locale, "Hapus pencarian", "Clear search")}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#1d2833] hover:text-zinc-600"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="w-full sm:w-44">
            <label
              htmlFor="status-filter"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Jenis status", "Status")}
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as OrderStatusFilter);
                setPage(0);
              }}
              className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
            >
              {STATUS_FILTERS.map((item) => (
                <option key={item} value={item}>
                  {item === "Semua"
                    ? tr(locale, "Semua status", "All statuses")
                    : statusLabel(item, locale)}{" "}
                  ({counts.get(item) ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-52">
            <label
              htmlFor="date-from"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Dari tanggal & waktu", "From date & time")}
            </label>
            <input
              id="date-from"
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
              htmlFor="date-to"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Sampai tanggal & waktu", "To date & time")}
            </label>
            <input
              id="date-to"
              type="datetime-local"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(0);
              }}
              className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-[11px] text-zinc-700 dark:text-zinc-300 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
            />
          </div>

          <div className="w-full sm:w-40">
            <label
              htmlFor="sort-order"
              className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
            >
              {tr(locale, "Urutkan", "Sort by")}
            </label>
            <select
              id="sort-order"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as OrderSortKey);
                setPage(0);
              }}
              className="h-10 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {tr(locale, option.label, SORT_LABELS_EN[option.value])}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!filterActive && sort === "newest"}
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
            `dari ${activeOrders.length} pesanan aktif`,
            `of ${activeOrders.length} active orders`,
          )}
          {filterActive ? tr(locale, " sesuai filter", " matching filters") : ""}
        </p>
        <Link
          href="/riwayat"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest dark:text-zinc-100 underline-offset-2 hover:underline"
        >
          {tr(
            locale,
            `Lihat riwayat selesai (${completedCount})`,
            `View completed history (${completedCount})`,
          )}
          <ChevronRightIcon className="h-3 w-3" />
        </Link>
      </div>

      <div className="mt-2 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] shadow-[0_1px_2px_rgba(16,24,20,0.04)]">
        {rows.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <caption className="sr-only">
                  {tr(
                    locale,
                    "Daftar pesanan aktif KriyaTrack beserta status dan sisa pembayaran",
                    "KriyaTrack active orders with status and remaining balance",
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
                      {tr(locale, "Tanggal", "Date")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold"
                    >
                      {tr(locale, "Total", "Total")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold"
                    >
                      {tr(locale, "Sisa", "Remaining")}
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
                    <OrderRow key={order.id} order={order} />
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
              itemLabel={tr(locale, "pesanan aktif", "active orders")}
            />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
              <SearchIcon className="h-5 w-5" />
            </span>
            <p className="mt-4 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {tr(locale, "Tidak ada pesanan yang cocok", "No matching orders")}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {query.trim()
                ? tr(
                    locale,
                    `Pencarian “${query.trim()}” tidak menemukan pesanan aktif pada filter ini. Coba kata kunci lain atau reset filter.`,
                    `Search “${query.trim()}” found no active orders with these filters. Try another keyword or reset the filters.`,
                  )
                : tr(
                    locale,
                    "Belum ada pesanan aktif yang sesuai dengan filter tanggal dan status.",
                    "No active orders match the date and status filters yet.",
                  )}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
            >
              {tr(locale, "Tampilkan semua pesanan", "Show all orders")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
