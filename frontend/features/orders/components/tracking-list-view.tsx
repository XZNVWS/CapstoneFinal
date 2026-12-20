"use client";

import Link from "next/link";
import { useMemo } from "react";
import { formatCurrency, formatDateTime, initials } from "@/shared/lib/format";
import { statusLabel, tr, useLocale } from "@/shared/lib/i18n";
import { isCompletedOrder, remainingBalance } from "@/features/orders/lib/orders";
import { ACTIVE_STATUSES, type OrderStatus } from "@/shared/types";
import { AlertIcon, ChevronRightIcon, HistoryIcon } from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { OrdersHubTabs } from "@/features/orders/components/orders-hub-tabs";
import { StatusPill } from "@/features/orders/components/status-pill";

export function TrackingListView() {
  const locale = useLocale();
  const { orders } = useOrders();

  const activeOrders = useMemo(
    () => orders.filter((order) => !isCompletedOrder(order)),
    [orders],
  );

  const completedCount = orders.length - activeOrders.length;

  const counts = useMemo(() => {
    const map = new Map<OrderStatus, number>(
      ACTIVE_STATUSES.map((status) => [status, 0]),
    );
    for (const order of activeOrders) {
      map.set(order.status, (map.get(order.status) ?? 0) + 1);
    }
    return map;
  }, [activeOrders]);

  const sorted = useMemo(
    () =>
      [...activeOrders].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [activeOrders],
  );

  return (
    <div>
      <OrdersHubTabs />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "Menu Progres & Pelunasan", "Progress & Payment Menu")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Progres & Pelunasan", "Progress & Payment")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Perbarui progres pesanan aktif secara berurutan, catat pelunasan, dan lihat riwayat perubahan status lengkap dengan waktunya.",
              "Update active order progress in sequence, record balance payments, and view the full status change history with timestamps.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start">
          <Link
            href="/riwayat"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
          >
            <HistoryIcon className="h-3.5 w-3.5" />
            {tr(
              locale,
              `Riwayat selesai (${completedCount})`,
              `Completed history (${completedCount})`,
            )}
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {ACTIVE_STATUSES.map((status) => (
          <div
            key={status}
            className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 py-2.5 shadow-[0_1px_2px_rgba(16,24,20,0.04)]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                {statusLabel(status, locale)}
              </p>
              <span className="font-mono text-sm font-bold text-forest dark:text-zinc-100">
                {counts.get(status) ?? 0}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-3 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong className="font-semibold">
            {tr(locale, "Aturan pelunasan.", "Payment rule.")}
          </strong>{" "}
          {tr(locale, "Status ", "")}
          <strong>{statusLabel("Siap Kirim", locale)}</strong>
          {tr(
            locale,
            " terkunci selama sisa pembayaran belum Rp 0. Catat pelunasan pada halaman detail sebelum memindahkan status.",
            " is locked until the remaining balance is Rp 0. Record the balance payment on the detail page before changing the status.",
          )}
        </p>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] shadow-[0_1px_2px_rgba(16,24,20,0.04)]">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3">
          <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
            {tr(
              locale,
              `Pesanan aktif (${sorted.length})`,
              `Active orders (${sorted.length})`,
            )}
          </h2>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
            {tr(locale, "Klik pesanan untuk memperbarui status", "Click an order to update its status")}
          </span>
        </div>

        {sorted.length > 0 ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {sorted.map((order) => {
              const remaining = remainingBalance(order);
              const lastEntry = order.history[order.history.length - 1];

              return (
                <li key={order.id}>
                  <Link
                    href={`/pelacakan/${order.id}`}
                    className="group flex flex-col gap-3 px-4 py-3.5 transition hover:bg-[#F4F0E8/70] dark:hover:bg-[#1d2833] focus:outline-none focus-visible:bg-[#F4F0E8/70] dark:focus-visible:bg-[#1d2833] sm:flex-row sm:items-center"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream dark:bg-[#243241] text-[11px] font-bold text-forest dark:text-zinc-100">
                      {initials(order.customerName)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {order.customerName}
                        </p>
                        <span className="hidden shrink-0 font-mono text-[10px] text-zinc-400 dark:text-zinc-500 sm:inline">
                          {order.code}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {order.product}
                        {order.variant ? ` • ${order.variant}` : ""}
                      </p>
                      {lastEntry && (
                        <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                          {tr(
                            locale,
                            `Diperbarui ${formatDateTime(lastEntry.at, locale)} WIB`,
                            `Updated ${formatDateTime(lastEntry.at, locale)} WIB`,
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <StatusPill status={order.status} />
                      <div className="text-right">
                        <p className="text-[9px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                          {tr(locale, "Sisa", "Remaining")}
                        </p>
                        <p
                          className={`text-xs font-semibold ${
                            remaining === 0
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-terracotta"
                          }`}
                        >
                          {formatCurrency(remaining)}
                        </p>
                      </div>
                      <ChevronRightIcon className="h-4 w-4 shrink-0 text-zinc-300 dark:text-zinc-600 transition group-hover:text-forest dark:group-hover:text-white" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {tr(locale, "Belum ada pesanan untuk dilacak", "No orders to track yet")}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {tr(
                locale,
                "Tambahkan pesanan PO terlebih dahulu melalui menu Input Pesanan.",
                "Add a PO order first through the Order Input menu.",
              )}
            </p>
            <Link
              href="/pesanan/baru"
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
            >
              {tr(locale, "Tambah PO sekarang", "Add PO now")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
