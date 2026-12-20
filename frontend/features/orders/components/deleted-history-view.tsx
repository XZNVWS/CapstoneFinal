"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  formatCurrency,
  formatDate,
  formatShortDate,
  formatTime,
  initials,
} from "@/shared/lib/format";
import { statusLabel, tr, useLocale } from "@/shared/lib/i18n";
import { orderTotal, remainingBalance } from "@/features/orders/lib/orders";
import type { Order } from "@/shared/types";
import {
  AlertIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  HistoryIcon,
  SearchIcon,
  TrashIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { OrdersHubTabs } from "@/features/orders/components/orders-hub-tabs";
import { Pagination } from "@/shared/components/pagination";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";
import { StatusPill } from "@/features/orders/components/status-pill";
import type { DeletedOrderRecord } from "@/features/orders/lib/deleted-orders-store";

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
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-1 text-base font-bold tracking-tight sm:text-lg ${
          accent
            ? "text-forest dark:text-zinc-100"
            : "text-zinc-800 dark:text-zinc-200"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
        {hint}
      </p>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
        {label}
      </dt>
      <dd className="mt-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
        {value || "—"}
      </dd>
    </div>
  );
}

function DeletedRow({
  record,
  expanded,
  onToggle,
}: {
  record: DeletedOrderRecord;
  expanded: boolean;
  onToggle: () => void;
}) {
  const locale = useLocale();
  const order: Order = record.order;
  const total = orderTotal(order);
  const paid = Math.min(order.dp, total);
  const remaining = remainingBalance(order);
  const history = [...(order.history ?? [])].reverse().slice(0, 6);

  return (
    <>
      <tr className="group transition-colors hover:bg-[#F4F0E8/70] dark:hover:bg-[#1d2833]">
        <td className="whitespace-nowrap px-3 py-2.5">
          <p className="font-mono text-[11px] font-semibold text-zinc-500 line-through decoration-red-300 dark:text-zinc-400 dark:decoration-red-900">
            {order.code}
          </p>
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-red-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-red-600 ring-1 ring-inset ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900/60">
            {tr(locale, "Dihapus", "Deleted")}
          </span>
        </td>

        <td className="px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              {initials(order.customerName)}
            </span>
            <div className="min-w-0">
              <p className="max-w-[150px] truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200 xl:max-w-[220px]">
                {order.customerName}
              </p>
              <p className="max-w-[150px] truncate text-[10px] text-zinc-400 dark:text-zinc-500 xl:max-w-[220px]">
                {order.contact}
              </p>
            </div>
          </div>
        </td>

        <td className="px-3 py-2.5">
          <p className="max-w-[190px] truncate text-xs font-medium text-zinc-800 dark:text-zinc-200 xl:max-w-[280px]">
            {order.product}
          </p>
          <p className="max-w-[190px] truncate text-[10px] text-zinc-400 dark:text-zinc-500 xl:max-w-[280px]">
            {order.quantity} pcs × {formatCurrency(order.unitPrice)}
          </p>
        </td>

        <td className="px-3 py-2.5">
          <StatusPill status={order.status} />
        </td>

        <td className="whitespace-nowrap px-3 py-2.5 text-right">
          <p className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
            {formatCurrency(total)}
          </p>
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
            {tr(locale, `Dibayar ${formatCurrency(paid)}`, `Paid ${formatCurrency(paid)}`)}
          </p>
        </td>

        <td className="whitespace-nowrap px-3 py-2.5">
          <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
            {formatDate(record.deletedAt, locale)}
          </p>
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
            {formatTime(record.deletedAt, locale)} WIB
            {record.deletedBy ? ` • ${record.deletedBy}` : ""}
          </p>
        </td>

        <td className="px-3 py-2.5 text-right">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-label={tr(
              locale,
              `Rincian pesanan dihapus ${order.code}`,
              `Details for deleted order ${order.code}`,
            )}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[10px] font-semibold text-zinc-600 transition hover:border-forest/30 hover:text-forest dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-500 dark:hover:text-white"
          >
            {tr(locale, "Rincian", "Details")}
            <ChevronDownIcon
              className={`h-3 w-3 transition-transform ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </button>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-[#F4F0E8]/50 dark:bg-[#141c24]">
          <td colSpan={7} className="px-4 py-3.5">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Snapshot pesanan", "Order snapshot")}
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <DetailItem label={tr(locale, "Kontak", "Contact")} value={order.contact} />
                  <DetailItem
                    label={tr(locale, "Spesifikasi", "Specification")}
                    value={order.variant ?? ""}
                  />
                  <DetailItem label={tr(locale, "Ukuran", "Size")} value={order.size ?? ""} />
                  <DetailItem label={tr(locale, "Warna", "Color")} value={order.color ?? ""} />
                  <DetailItem
                    label={tr(locale, "Alamat pengiriman", "Shipping address")}
                    value={order.shippingAddress}
                  />
                  <DetailItem label={tr(locale, "Catatan", "Notes")} value={order.notes ?? ""} />
                  <DetailItem
                    label={tr(locale, "DP / terbayar", "DP / paid")}
                    value={formatCurrency(paid)}
                  />
                  <DetailItem
                    label={tr(locale, "Sisa pelunasan", "Remaining balance")}
                    value={formatCurrency(remaining)}
                  />
                </dl>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Riwayat status terakhir", "Latest status history")}
                </p>
                {history.length > 0 ? (
                  <ol className="mt-2 space-y-1.5">
                    {history.map((entry, index) => (
                      <li
                        key={`${entry.status}-${entry.at}-${index}`}
                        className="flex items-start gap-2 text-[10px]"
                      >
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                            {statusLabel(entry.status, locale)}
                            <span className="ml-1.5 font-normal text-zinc-400 dark:text-zinc-500">
                              {formatShortDate(entry.at, locale)} {formatTime(entry.at, locale)}
                            </span>
                          </p>
                          {entry.note && (
                            <p className="text-zinc-500 dark:text-zinc-400">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-[10px] text-zinc-400 dark:text-zinc-500">
                    {tr(
                      locale,
                      "Tidak ada riwayat status tersimpan.",
                      "No status history recorded.",
                    )}
                  </p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function DeletedHistoryView() {
  const locale = useLocale();
  const { deletedOrders, clearDeletedOrders } = useOrders();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return deletedOrders;
    return deletedOrders.filter((record) => {
      const order = record.order;
      return [order.code, order.customerName, order.contact, order.product]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [deletedOrders, query]);

  const stats = useMemo(() => {
    const totalValue = deletedOrders.reduce(
      (sum, record) => sum + orderTotal(record.order),
      0,
    );
    const totalPaid = deletedOrders.reduce((sum, record) => {
      const total = orderTotal(record.order);
      return sum + Math.min(record.order.dp, total);
    }, 0);
    const latest = deletedOrders[0];

    return {
      count: deletedOrders.length,
      totalValue,
      totalPaid,
      latest: latest
        ? `${formatShortDate(latest.deletedAt, locale)} ${formatTime(latest.deletedAt, locale)}`
        : "—",
    };
  }, [deletedOrders, locale]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  function handleClear() {
    setConfirmClearOpen(true);
  }

  return (
    <div>
      <ConfirmDialog
        open={confirmClearOpen}
        title={tr(locale, "Bersihkan arsip?", "Clear the archive?")}
        message={tr(
          locale,
          "Bersihkan seluruh catatan pesanan yang dihapus? Tindakan ini hanya menghapus arsip lokal di browser ini dan tidak bisa dibatalkan.",
          "Clear the entire deleted-order log? This only removes the local archive in this browser and cannot be undone.",
        )}
        confirmLabel={tr(locale, "Bersihkan", "Clear")}
        destructive
        onConfirm={() => {
          clearDeletedOrders();
          setExpandedId(null);
          setPage(0);
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
      <OrdersHubTabs />

      <Link
        href="/pesanan"
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 transition hover:text-forest dark:text-zinc-400 dark:hover:text-white"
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
            {tr(locale, "Riwayat Dihapus", "Deleted History")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Jejak pesanan yang pernah dihapus dari dashboard ini, supaya tidak bingung kalau data tiba-tiba hilang.",
              "A trail of orders deleted from this dashboard, so missing data never feels like a mystery.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClear}
            disabled={deletedOrders.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900/50 dark:bg-[#18212b] dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <TrashIcon className="h-4 w-4" />
            {tr(locale, "Bersihkan riwayat", "Clear history")}
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          {tr(
            locale,
            "Catatan ini disimpan lokal di browser ini saja. Backend menghapus pesanan secara permanen, jadi arsip tidak muncul di perangkat/browser lain. Penghapusan yang dilakukan sebelum fitur ini aktif juga tidak tercatat.",
            "This log lives only in this browser. The backend deletes orders permanently, so the archive does not appear on other devices/browsers. Deletions made before this feature existed are not recorded.",
          )}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <SummaryCard
          label={tr(locale, "Pesanan dihapus", "Deleted orders")}
          value={String(stats.count)}
          hint={tr(locale, "Tercatat di browser ini", "Recorded in this browser")}
          accent
        />
        <SummaryCard
          label={tr(locale, "Total nilai", "Total value")}
          value={formatCurrency(stats.totalValue)}
          hint={tr(locale, "Sebelum dihapus", "Before deletion")}
        />
        <SummaryCard
          label={tr(locale, "Sudah dibayar", "Already paid")}
          value={formatCurrency(stats.totalPaid)}
          hint={tr(locale, "DP / pelunasan tercatat", "Recorded DP / payments")}
        />
        <SummaryCard
          label={tr(locale, "Terakhir dihapus", "Last deleted")}
          value={stats.latest}
          hint={tr(locale, "Waktu penghapusan terbaru", "Most recent deletion")}
        />
      </div>

      <div className="mt-5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-4">
        <div className="min-w-[200px] flex-1">
          <label
            htmlFor="deleted-search"
            className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500"
          >
            {tr(locale, "Cari riwayat dihapus", "Search deleted history")}
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="deleted-search"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
                setExpandedId(null);
              }}
              placeholder={tr(
                locale,
                "Nama, produk, kontak, atau kode PO...",
                "Name, product, contact, or PO code...",
              )}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-9 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10 dark:border-zinc-800 dark:bg-[#18212b] dark:text-zinc-100 dark:placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(0);
                }}
                aria-label={tr(locale, "Hapus pencarian", "Clear search")}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:text-zinc-500 dark:hover:bg-[#1d2833]"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
          {tr(locale, "Menampilkan", "Showing")}{" "}
          <span className="font-semibold text-zinc-600 dark:text-zinc-400">
            {filtered.length}
          </span>{" "}
          {tr(
            locale,
            `dari ${deletedOrders.length} pesanan dihapus`,
            `of ${deletedOrders.length} deleted orders`,
          )}
        </p>
        <Link
          href="/riwayat"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest underline-offset-2 hover:underline dark:text-zinc-100"
        >
          {tr(locale, "Lihat riwayat selesai", "View completed history")}
          <ChevronRightIcon className="h-3 w-3" />
        </Link>
      </div>

      <div className="mt-2 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b]">
        {rows.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left">
                <caption className="sr-only">
                  {tr(
                    locale,
                    "Riwayat pesanan KriyaTrack yang sudah dihapus",
                    "KriyaTrack deleted order history",
                  )}
                </caption>
                <thead>
                  <tr className="border-b border-zinc-100 bg-[#F4F0E8/70] text-[10px] uppercase tracking-[0.1em] text-zinc-500 dark:border-zinc-800 dark:bg-[#1d2833]/70 dark:text-zinc-400">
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
                      {tr(locale, "Status terakhir", "Last status")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold"
                    >
                      {tr(locale, "Total", "Total")}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {tr(locale, "Dihapus pada", "Deleted on")}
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
                  {rows.map((record) => (
                    <DeletedRow
                      key={`${record.order.id}-${record.deletedAt}`}
                      record={record}
                      expanded={expandedId === record.order.id}
                      onToggle={() =>
                        setExpandedId((previous) =>
                          previous === record.order.id
                            ? null
                            : record.order.id,
                        )
                      }
                    />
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
              itemLabel={tr(locale, "pesanan dihapus", "deleted orders")}
            />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream text-forest dark:bg-[#243241] dark:text-zinc-100">
              <HistoryIcon className="h-5 w-5" />
            </span>
            <p className="mt-4 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {query.trim()
                ? tr(locale, "Tidak ada riwayat yang cocok", "No matching history")
                : tr(locale, "Belum ada pesanan yang dihapus", "No deleted orders yet")}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {query.trim()
                ? tr(
                    locale,
                    "Coba kata kunci lain atau kosongkan pencarian.",
                    "Try another keyword or clear the search.",
                  )
                : tr(
                    locale,
                    "Pesanan yang kamu hapus dari dashboard akan tercatat di sini beserta snapshot datanya.",
                    "Orders you delete from the dashboard will appear here with their data snapshot.",
                  )}
            </p>
            {query.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(0);
                }}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:bg-[#3d566b] dark:hover:bg-[#4a6580]"
              >
                {tr(locale, "Tampilkan semua", "Show all")}
              </button>
            ) : (
              <Link
                href="/pesanan"
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:bg-[#3d566b] dark:hover:bg-[#4a6580]"
              >
                {tr(locale, "Buka Pesanan PO", "Open PO Orders")}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
