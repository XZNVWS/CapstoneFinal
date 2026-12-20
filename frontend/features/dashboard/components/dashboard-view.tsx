"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { exportOrdersCsv } from "@/features/orders/lib/csv";
import { countByStatus } from "@/features/orders/lib/filters";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatTime,
  initials,
} from "@/shared/lib/format";
import { statusLabel, tr, useLocale } from "@/shared/lib/i18n";
import {
  isCompletedOrder,
  orderTotal,
  remainingBalance,
} from "@/features/orders/lib/orders";
import {
  ACTIVE_STATUSES,
  type Order,
  type OrderStatus,
} from "@/shared/types";
import {
  comparisonText,
  computeDueInvoices,
  computePaymentMethodStats,
  computeRevenueProjection,
  computeTrendSeries,
  ordersInPreviousPeriod,
  ordersInRange,
  type DashboardRangeKey,
  type TrendMode,
} from "@/features/ai/lib/ai";
import {
  AlertIcon,
  CheckIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlusIcon,
  SparklesIcon,
} from "@/shared/components/icons";
import { AiSummaryPanel } from "@/features/ai/components/ai-summary-panel";
import { CategoryContribution } from "@/features/dashboard/components/category-contribution";
import { TrendChart } from "@/features/dashboard/components/trend-chart";
import { useOrders } from "@/features/orders/components/orders-provider";
import { StatusPill } from "@/features/orders/components/status-pill";

const STATUS_BAR_COLORS: Record<OrderStatus, string> = {
  DP: "bg-terracotta",
  Produksi: "bg-forest",
  Pelunasan: "bg-amber-500",
  "Siap Kirim": "bg-sky-500",
  Selesai: "bg-emerald-500",
};

const RANGE_OPTIONS: { key: DashboardRangeKey; label: string; labelEn: string }[] = [
  { key: "session", label: "Sesi Aktif", labelEn: "Active Session" },
  { key: 7, label: "7 Hari", labelEn: "7 Days" },
  { key: 30, label: "30 Hari", labelEn: "30 Days" },
  { key: 90, label: "90 Hari", labelEn: "90 Days" },
];

type MetricCardProps = {
  label: string;
  value: string;
  icon: ReactNode;
  accent?: boolean;
  comparison?: string | null;
  meta: Array<{ label: string; value: string }>;
};

function MetricCard({
  label,
  value,
  icon,
  accent,
  comparison,
  meta,
}: MetricCardProps) {
  return (
    <div className="group rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] transition hover:border-zinc-300/80 dark:border-zinc-800 dark:bg-[#18212b] dark:hover:border-zinc-700">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
          {label}
        </p>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            accent
              ? "bg-terracotta/15 text-terracotta dark:bg-terracotta/20 dark:text-[#e6cf9a]"
              : "bg-cream text-forest dark:bg-[#243241] dark:text-zinc-200"
          }`}
        >
          {icon}
        </span>
      </div>
      <p
        className={`mt-1.5 font-mono text-lg font-bold tracking-tight tabular-nums sm:text-xl ${
          accent ? "text-terracotta dark:text-[#e6cf9a]" : "text-forest dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
      {comparison ? (
        <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
          {comparison}
        </p>
      ) : null}
      <dl className="mt-2.5 space-y-1 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
        {meta.map((item) => (
          <div key={item.label} className="flex items-baseline justify-between gap-2">
            <dt className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
              {item.label}
            </dt>
            <dd className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ProjectionStat({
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
    <div className="rounded-xl border border-forest-olive/20 bg-white px-3 py-2.5 dark:border-[#2b3f52] dark:bg-[#18212b]">
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-sm font-bold tracking-tight tabular-nums sm:text-base ${
          accent ? "text-forest-olive dark:text-[#9db3c4]" : "text-forest dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[9px] text-zinc-400 dark:text-zinc-500">{hint}</p>
    </div>
  );
}

function RecentOrderRow({ order }: { order: Order }) {
  const locale = useLocale();
  return (
    <li>
      <Link
        href={`/pelacakan/${order.id}`}
        className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-[#F4F0E8/70] dark:hover:bg-[#1d2833]"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-[10px] font-bold text-forest dark:bg-[#243241] dark:text-zinc-200">
          {initials(order.customerName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {order.customerName}
          </p>
          <p className="truncate text-[10px] text-zinc-400 dark:text-zinc-500">
            {order.code} • {order.product} • {order.quantity} pcs
          </p>
        </div>
        <div className="hidden shrink-0 text-right sm:block">
          <p className="font-mono text-[11px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
            {formatCurrency(orderTotal(order))}
          </p>
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
            {formatDate(order.createdAt, locale)} • {formatTime(order.createdAt, locale)}
          </p>
        </div>
        <StatusPill status={order.status} />
      </Link>
    </li>
  );
}

export function DashboardView() {
  const locale = useLocale();
  const { orders } = useOrders();
  const [range, setRange] = useState<DashboardRangeKey>("session");
  const [chartMode, setChartMode] = useState<TrendMode>("revenue");
  const [categoryMode, setCategoryMode] = useState<"share" | "type">("share");

  const [now] = useState(() => Date.now());

  const rangeOrders = useMemo(
    () => ordersInRange(orders, range, now),
    [orders, range, now],
  );
  const prevOrders = useMemo(
    () => ordersInPreviousPeriod(orders, range, now),
    [orders, range, now],
  );

  const activeOrders = useMemo(
    () => rangeOrders.filter((order) => !isCompletedOrder(order)),
    [rangeOrders],
  );
  const completedOrders = useMemo(
    () => rangeOrders.filter((order) => isCompletedOrder(order)),
    [rangeOrders],
  );

  const counts = useMemo(() => countByStatus(activeOrders), [activeOrders]);
  const recent = useMemo(() => {
    return [...activeOrders]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 5);
  }, [activeOrders]);

  const productionList = useMemo(() => {
    const production = new Map<string, { quantity: number; orders: number }>();
    for (const order of activeOrders) {
      if (order.status !== "DP" && order.status !== "Produksi") continue;
      const current = production.get(order.product) ?? {
        quantity: 0,
        orders: 0,
      };
      production.set(order.product, {
        quantity: current.quantity + order.quantity,
        orders: current.orders + 1,
      });
    }
    return [...production.entries()]
      .map(([product, value]) => ({ product, ...value }))
      .sort((a, b) => b.quantity - a.quantity);
  }, [activeOrders]);

  const dueInvoices = useMemo(
    () => computeDueInvoices(rangeOrders, now),
    [rangeOrders, now],
  );

  const paymentStats = useMemo(
    () => computePaymentMethodStats(rangeOrders),
    [rangeOrders],
  );

  const trend = useMemo(
    () => computeTrendSeries(rangeOrders, chartMode),
    [rangeOrders, chartMode],
  );

  const projection = useMemo(
    () => computeRevenueProjection(rangeOrders, prevOrders, range, now),
    [rangeOrders, prevOrders, range, now],
  );

  // Indikator KPI: total unit produk dan rata-rata nilai transaksi.
  const activeUnits = activeOrders.reduce(
    (sum, order) => sum + order.quantity,
    0,
  );
  const completedUnits = completedOrders.reduce(
    (sum, order) => sum + order.quantity,
    0,
  );
  const activeValue = activeOrders.reduce(
    (sum, order) => sum + orderTotal(order),
    0,
  );
  const completedValue = completedOrders.reduce(
    (sum, order) => sum + orderTotal(order),
    0,
  );
  const outstanding = activeOrders.reduce(
    (sum, order) => sum + remainingBalance(order),
    0,
  );
  const avgActiveValue =
    activeOrders.length > 0 ? activeValue / activeOrders.length : 0;
  const avgCompletedValue =
    completedOrders.length > 0 ? completedValue / completedOrders.length : 0;
  const outstandingValues = activeOrders.map((order) => remainingBalance(order));
  const avgOutstanding =
    outstandingValues.length > 0
      ? outstandingValues.reduce((sum, value) => sum + value, 0) /
        outstandingValues.length
      : 0;

  // Periode sebelumnya untuk perbandingan.
  const prevActiveCount = prevOrders.filter(
    (order) => !isCompletedOrder(order),
  ).length;
  const prevActiveValue = prevOrders
    .filter((order) => !isCompletedOrder(order))
    .reduce((sum, order) => sum + orderTotal(order), 0);
  const prevCompletedCount = prevOrders.filter((order) =>
    isCompletedOrder(order),
  ).length;
  const prevOutstanding = prevOrders
    .filter((order) => !isCompletedOrder(order))
    .reduce((sum, order) => sum + remainingBalance(order), 0);

  const comparisonActiveCount = comparisonText(
    activeOrders.length,
    prevActiveCount,
  );
  const comparisonActiveValue = comparisonText(activeValue, prevActiveValue);
  const comparisonOutstanding = comparisonText(outstanding, prevOutstanding);
  const comparisonCompletedCount = comparisonText(
    completedOrders.length,
    prevCompletedCount,
  );

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "KriyaTrack • Sesi Open PO • Desember 2026", "KriyaTrack • Open PO Session • December 2026")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            Dashboard
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Ringkasan pesanan, pembayaran, dan kesiapan produksi dalam satu tampilan.",
              "Orders, payments, and production readiness in one overview.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/pesanan/baru"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest px-3.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-forest-700"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            {tr(locale, "Tambah pesanan", "Add order")}
          </Link>
          <Link
            href="/batch"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-[11px] font-semibold text-zinc-600 transition hover:border-forest/30 hover:text-forest dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
          >
            <SparklesIcon className="h-3.5 w-3.5" />
            {tr(locale, "Kelola batch", "Manage batches")}
          </Link>
          <Link
            href="/form"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-[11px] font-semibold text-zinc-600 transition hover:border-forest/30 hover:text-forest dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
          >
            <ExternalLinkIcon className="h-3.5 w-3.5" />
            {tr(locale, "Form publik", "Public form")}
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {RANGE_OPTIONS.map((option) => {
          const active = range === option.key;
          return (
            <button
              key={String(option.key)}
              type="button"
              onClick={() => setRange(option.key)}
              className={`inline-flex h-9 items-center justify-center rounded-lg border px-3 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 ${
                active
                  ? "border-forest bg-forest text-white dark:border-[#3d566b] dark:bg-[#3d566b]"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-forest/30 hover:text-forest dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
              }`}
            >
              {tr(locale, option.label, option.labelEn)}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => exportOrdersCsv(rangeOrders, "kriyatrack-dashboard.csv")}
          disabled={rangeOrders.length === 0}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-600 transition hover:border-forest/30 hover:text-forest disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
        >
          <DownloadIcon className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={tr(locale, "Pesanan aktif", "Active orders")}
          value={formatNumber(activeOrders.length)}
          icon={<ClipboardListIcon className="h-4 w-4" />}
          accent={activeOrders.length > 0}
          comparison={comparisonActiveCount}
          meta={[
            {
              label: tr(locale, "Total unit produk", "Total product units"),
              value: formatNumber(activeUnits),
            },
            {
              label: tr(locale, "Rata-rata nilai transaksi", "Average order value"),
              value: formatCurrency(avgActiveValue),
            },
          ]}
        />
        <MetricCard
          label={tr(locale, "Nilai pesanan aktif", "Active order value")}
          value={formatCurrency(activeValue)}
          icon={<CheckIcon className="h-4 w-4" />}
          comparison={comparisonActiveValue}
          meta={[
            {
              label: tr(locale, "Total unit produk", "Total product units"),
              value: formatNumber(activeUnits),
            },
            {
              label: tr(locale, "Rata-rata nilai transaksi", "Average order value"),
              value: formatCurrency(avgActiveValue),
            },
          ]}
        />
        <MetricCard
          label={tr(locale, "Sisa tagihan", "Outstanding balance")}
          value={formatCurrency(outstanding)}
          icon={<AlertIcon className="h-4 w-4" />}
          accent={outstanding > 0}
          comparison={comparisonOutstanding}
          meta={[
            {
              label: tr(locale, "Total unit produk", "Total product units"),
              value: formatNumber(activeUnits),
            },
            {
              label: tr(locale, "Rata-rata sisa tagihan", "Average outstanding balance"),
              value: formatCurrency(avgOutstanding),
            },
          ]}
        />
        <MetricCard
          label={tr(locale, "Pesanan selesai", "Completed orders")}
          value={formatNumber(completedOrders.length)}
          icon={<CheckIcon className="h-4 w-4" />}
          comparison={comparisonCompletedCount}
          meta={[
            {
              label: tr(locale, "Total unit produk", "Total product units"),
              value: formatNumber(completedUnits),
            },
            {
              label: tr(locale, "Rata-rata nilai transaksi", "Average order value"),
              value: formatCurrency(avgCompletedValue),
            },
          ]}
        />
      </div>

      <div className="mt-4">
        <AiSummaryPanel orders={rangeOrders} rangeKey={range} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
                  {tr(locale, "Analitik & Proyeksi", "Analytics & Projection")}
                </h2>
                <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    "Tren penjualan, kontribusi kategori, dan proyeksi omzet.",
                    "Sales trends, category contribution, and revenue projections.",
                  )}
                </p>
              </div>
              <div className="flex shrink-0 gap-1 rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-[#141c24]">
                <button
                  type="button"
                  onClick={() => setChartMode("revenue")}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                    chartMode === "revenue"
                      ? "bg-forest text-white dark:bg-[#3d566b]"
                      : "text-zinc-500 hover:text-forest dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tr(locale, "Nominal", "Amount")}
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode("units")}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                    chartMode === "units"
                      ? "bg-forest text-white dark:bg-[#3d566b]"
                      : "text-zinc-500 hover:text-forest dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tr(locale, "Unit", "Units")}
                </button>
              </div>
            </div>

            <div className="mt-3 rounded-xl bg-[#F4F0E8/70] p-3 dark:bg-[#1d2833]/70">
              <TrendChart
                labels={trend.labels}
                values={trend.values}
                mode={chartMode}
              />
            </div>

            <div className="mt-4">
              <div className="flex shrink-0 gap-1 rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-[#141c24]">
                <button
                  type="button"
                  onClick={() => setCategoryMode("share")}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                    categoryMode === "share"
                      ? "bg-forest text-white dark:bg-[#3d566b]"
                      : "text-zinc-500 hover:text-forest dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tr(locale, "Porsi pendapatan", "Revenue share")}
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryMode("type")}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                    categoryMode === "type"
                      ? "bg-forest text-white dark:bg-[#3d566b]"
                      : "text-zinc-500 hover:text-forest dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tr(locale, "Reguler vs Custom", "Regular vs Custom")}
                </button>
              </div>
              <div className="mt-2 rounded-xl bg-[#F4F0E8/70] p-3 dark:bg-[#1d2833]/70">
                <CategoryContribution orders={rangeOrders} mode={categoryMode} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-forest-olive/25 bg-forest-olive/[0.06] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-[#2b3f52] dark:bg-[#16222d] sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
                  {tr(locale, "Proyeksi Omzet", "Revenue Projection")}
                </h2>
                <p className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    locale,
                    "Bagian dari Analitik & Proyeksi — dihitung dari data pesanan pada rentang terpilih.",
                    "Part of Analytics & Projection — calculated from orders in the selected range.",
                  )}
                </p>
              </div>
              <span className="rounded-full border border-forest-olive/25 bg-white px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-forest-olive dark:border-zinc-700 dark:bg-[#18212b] dark:text-[#9db3c4]">
                {tr(locale, "Lokal • tanpa API", "Local • no API")}
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <ProjectionStat
                label={tr(locale, "Rata-rata per hari", "Daily average")}
                value={formatCurrency(projection.dailyAverage)}
                hint={tr(
                  locale,
                  `${projection.daysAnalyzed} hari dianalisis`,
                  `${projection.daysAnalyzed} ${projection.daysAnalyzed === 1 ? "day" : "days"} analyzed`,
                )}
              />
              <ProjectionStat
                label={tr(locale, "Proyeksi 30 hari", "30-day projection")}
                value={formatCurrency(projection.projected30Days)}
                hint={tr(locale, "Berdasarkan laju saat ini", "At current run rate")}
                accent
              />
              <ProjectionStat
                label={tr(locale, "Potensi + tagihan", "Potential + unpaid")}
                value={formatCurrency(projection.potentialTotal)}
                hint={`${tr(locale, "Sisa tagihan", "Unpaid")}: ${formatCurrency(projection.outstanding)}`}
              />
            </div>

            <p className="mt-3 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {projection.note}
              {projection.growthText
                ? ` ${projection.growthText} (${tr(locale, "laju harian", "daily run rate")}).`
                : ""}
            </p>
          </section>

          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
                  {tr(locale, "Pesanan terbaru", "Recent orders")}
                </h2>
                <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    "5 pesanan aktif yang paling baru masuk.",
                    "5 most recent active orders.",
                  )}
                </p>
              </div>
              <Link
                href="/pesanan"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline dark:text-[#9db3c4]"
              >
                {tr(locale, "Lihat semua", "View all")}
                <ChevronRightIcon className="h-3 w-3" />
              </Link>
            </div>

            {recent.length > 0 ? (
              <ul className="mt-2 divide-y divide-zinc-100">
                {recent.map((order) => (
                  <RecentOrderRow key={order.id} order={order} />
                ))}
              </ul>
            ) : (
              <p className="mt-6 rounded-xl border border-dashed border-zinc-200 px-3 py-6 text-center text-[11px] text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
                {tr(
                  locale,
                  "Belum ada pesanan aktif. Tambahkan pesanan atau bagikan form publik.",
                  "No active orders yet. Add an order or share the public form.",
                )}
              </p>
            )}

            <div className="mt-4 rounded-xl bg-[#F4F0E8/70] px-3 py-2.5 dark:bg-[#1d2833]/70">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Sebaran status", "Status distribution")}
                </p>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, `${activeOrders.length} aktif`, `${activeOrders.length} active`)}
                </span>
              </div>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white dark:bg-zinc-800">
                {ACTIVE_STATUSES.map((status) => {
                  const count = counts.get(status) ?? 0;
                  if (count === 0 || activeOrders.length === 0) return null;
                  return (
                    <span
                      key={status}
                      className={STATUS_BAR_COLORS[status]}
                      style={{
                        width: `${(count / activeOrders.length) * 100}%`,
                      }}
                      title={`${statusLabel(status, locale)}: ${count}`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                {ACTIVE_STATUSES.map((status) => (
                  <span key={status} className="inline-flex items-center gap-1">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${STATUS_BAR_COLORS[status]}`}
                    />
                    {statusLabel(status, locale)} {counts.get(status) ?? 0}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
                  {tr(locale, "Tagihan jatuh tempo", "Due invoices")}
                </h2>
                <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    "Pesanan aktif berjalan dengan sisa tagihan, terurut dari yang tertunggak paling lama.",
                    "Active orders with an outstanding balance, oldest overdue first.",
                  )}
                </p>
              </div>
            </div>

            {dueInvoices.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {dueInvoices.slice(0, 4).map((item) => (
                  <li
                    key={item.order.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-950/30"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        {item.order.customerName}
                      </p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-300/80">
                        {item.order.code}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[11px] font-semibold tabular-nums text-amber-900 dark:text-amber-200">
                        {formatCurrency(item.remaining)}
                      </p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-300/80">
                        {tr(
                          locale,
                          `${item.days} hari menunggu`,
                          `${item.days} ${item.days === 1 ? "day" : "days"} waiting`,
                        )}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                <CheckIcon className="h-4 w-4 shrink-0" />
                {tr(locale, "Semua tagihan sudah lunas.", "All balances are settled.")}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-5">
            <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Kesiapan produksi", "Production readiness")}
            </h2>
            <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Total pcs dari pesanan berstatus DP dan Produksi.",
                "Total pcs from orders in DP and Production.",
              )}
            </p>

            {productionList.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {productionList.slice(0, 5).map((item) => (
                  <li
                    key={item.product}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                        {item.product}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {tr(
                          locale,
                          `${item.orders} pesanan`,
                          `${item.orders} ${item.orders === 1 ? "order" : "orders"}`,
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-cream px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-forest dark:bg-[#243241] dark:text-zinc-200">
                      {item.quantity} pcs
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[11px] text-zinc-400 dark:text-zinc-500">
                {tr(locale, "Belum ada antrean produksi.", "No production queue yet.")}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-zinc-800 dark:bg-[#18212b] sm:p-5">
            <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Metode pembayaran teratas", "Top payment methods")}
            </h2>
            <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Cara pembayaran paling sering tercatat pada data aktif.",
                "Most frequently recorded payment methods in active data.",
              )}
            </p>

            {paymentStats.slice(0, 3).map((stat) => (
              <div
                key={stat.method}
                className="mt-3 flex items-center justify-between gap-3"
              >
                <p className="truncate text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                  {stat.method}
                </p>
                <span className="shrink-0 rounded-lg bg-cream px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-forest dark:bg-[#243241] dark:text-zinc-200">
                  {tr(
                    locale,
                    `${stat.count} pesanan`,
                    `${stat.count} ${stat.count === 1 ? "order" : "orders"}`,
                  )}
                </span>
              </div>
            ))}
            {paymentStats.length === 0 ? (
              <p className="mt-4 text-[11px] text-zinc-400 dark:text-zinc-500">
                {tr(locale, "Belum ada data.", "No data yet.")}
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
