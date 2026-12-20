import { daysSince } from "@/features/alerts/lib/alerts";
import { formatCurrency } from "@/shared/lib/format";
import {
  isCompletedOrder,
  orderTotal,
  remainingBalance,
} from "@/features/orders/lib/orders";
import type { Order } from "@/shared/types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Kunci rentang waktu yang didukung dashboard. */
export type DashboardRangeKey = "session" | 7 | 30 | 90;

/** Rentang yang dipilih dashboard: semua pesanan (sesi aktif) atau N hari terakhir. */
export function ordersInRange(
  orders: Order[],
  key: DashboardRangeKey,
  now: number,
): Order[] {
  if (key === "session") return orders;
  const from = now - key * DAY_MS;
  return orders.filter((order) => {
    const time = new Date(order.createdAt).getTime();
    return time >= from;
  });
}

/**
 * Periode sebelumnya untuk perbandingan KPI: untuk rentang N hari,
 * periode sebelumnya adalah window [now - 2N, now - N).
 */
export function ordersInPreviousPeriod(
  orders: Order[],
  key: DashboardRangeKey,
  now: number,
): Order[] {
  if (key === "session") return [];
  const currentFrom = now - key * DAY_MS;
  return orders.filter((order) => {
    const time = new Date(order.createdAt).getTime();
    return time >= currentFrom - key * DAY_MS && time < currentFrom;
  });
}

// ---------------------------------------------------------------------------
// Ringkasan AI (3 poin sorotan)
// ---------------------------------------------------------------------------

export type AiSummaryItem = {
  point: string;
  detail: string;
};

export type AiSummary = {
  items: AiSummaryItem[];
  generatedAt: string;
};

function topProductionProduct(orders: Order[]): string | null {
  const quantities = new Map<string, number>();
  for (const order of orders) {
    if (order.status !== "DP" && order.status !== "Produksi") continue;
    quantities.set(
      order.product,
      (quantities.get(order.product) ?? 0) + order.quantity,
    );
  }
  let bestName: string | null = null;
  let bestQuantity = 0;
  for (const [name, quantity] of quantities) {
    if (quantity > bestQuantity) {
      bestName = name;
      bestQuantity = quantity;
    }
  }
  return bestName === null ? null : `${bestName} — ${bestQuantity} pcs`;
}

function topOverdueCustomer(orders: Order[], now: number): string | null {
  let oldest: { name: string; remaining: number; days: number } | null = null;
  for (const order of orders) {
    if (isCompletedOrder(order)) continue;
    const remaining = remainingBalance(order);
    if (remaining <= 0) continue;
    const days = daysSince(order.updatedAt, now);
    if (
      !oldest ||
      days > oldest.days ||
      (days === oldest.days && remaining > oldest.remaining)
    ) {
      oldest = { name: order.customerName, remaining, days };
    }
  }
  return oldest === null
    ? null
    : `${oldest.name} — ${formatCurrency(oldest.remaining)} (menunggu ${oldest.days} hari)`;
}

/** Total nilai semua pesanan (jumlah total pesanan). */
export function totalOrderValue(orders: Order[]): number {
  return orders.reduce((sum, order) => sum + orderTotal(order), 0);
}

/** Menghitung 3 poin sorotan ringkasan AI dari seluruh data pesanan. */
export function computeAiSummary(orders: Order[], now = Date.now()): AiSummary {
  const totalValue = orders.reduce((sum, order) => sum + orderTotal(order), 0);
  const outstanding = orders
    .filter((order) => !isCompletedOrder(order))
    .reduce((sum, order) => sum + remainingBalance(order), 0);
  const productionFocus = topProductionProduct(orders);
  const customerWarning = topOverdueCustomer(orders, now);

  const items: AiSummaryItem[] = [
    {
      point: "Omzet vs sisa tagihan",
      detail: `Omzet ${formatCurrency(totalValue)} • Sisa tagihan belum lunas ${formatCurrency(outstanding)}`,
    },
    {
      point: "Prioritas produksi",
      detail:
        productionFocus ?? "Belum ada pesanan menunggu produksi.",
    },
    {
      point: "Tagihan tertunggak terlama",
      detail:
        customerWarning ?? "Tidak ada tagihan jatuh tempo.",
    },
  ];

  return { items, generatedAt: new Date().toISOString() };
}

let summaryCache: { orders: Order[]; summary: AiSummary } | null = null;

/** Cache modul: hasil dihitung sekali per identitas array pesanan. */
export function getAiSummaryCached(orders: Order[]): AiSummary {
  if (summaryCache && summaryCache.orders === orders) {
    return summaryCache.summary;
  }
  const summary = computeAiSummary(orders);
  summaryCache = { orders, summary };
  return summary;
}

const SUMMARY_STORAGE_PREFIX = "kriyatrack.ai.summary.v1:";

/** Kunci cache localStorage: berubah bila rentang atau isi data berubah. */
export function summaryCacheKey(
  rangeKey: DashboardRangeKey,
  orders: Order[],
): string {
  const fingerprint = orders.reduce((sum, order) => {
    const updated = new Date(order.updatedAt).getTime();
    return sum + (Number.isFinite(updated) ? updated : 0);
  }, 0);
  return `${SUMMARY_STORAGE_PREFIX}${String(rangeKey)}:${orders.length}:${fingerprint}`;
}

export function readCachedSummary(key: string): AiSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AiSummary>;
    if (
      typeof parsed.generatedAt !== "string" ||
      !Array.isArray(parsed.items) ||
      parsed.items.length !== 3
    ) {
      return null;
    }
    return { items: parsed.items, generatedAt: parsed.generatedAt };
  } catch {
    return null;
  }
}

export function writeCachedSummary(key: string, summary: AiSummary): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(summary));
  } catch {
    // Penyimpanan lokal penuh/tidak tersedia: ringkasan tetap tampil.
  }
}

// ---------------------------------------------------------------------------
// Grafik tren (nominal pendapatan atau jumlah unit)
// ---------------------------------------------------------------------------

export type TrendMode = "revenue" | "units";

export type TrendSeries = {
  labels: string[];
  values: number[];
};

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "2-digit",
  }).format(date);
}

/** Menghitung tren bulanan dari createdAt; nominal = total pesanan, unit = jumlah pcs. */
export function computeTrendSeries(
  orders: Order[],
  mode: TrendMode,
): TrendSeries {
  const buckets = new Map<string, { key: string; label: string; value: number }>();
  for (const order of orders) {
    const date = new Date(order.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key, label: monthLabel(date), value: 0 };
      buckets.set(key, bucket);
    }
    bucket.value += mode === "revenue" ? orderTotal(order) : order.quantity;
  }
  const sorted = [...buckets.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
  return {
    labels: sorted.map((bucket) => bucket.label),
    values: sorted.map((bucket) => bucket.value),
  };
}

// ---------------------------------------------------------------------------
// Kontribusi kategori & perbandingan reguler/custom
// ---------------------------------------------------------------------------

export type CategoryShare = {
  name: string;
  value: number;
  share: number;
};

export type CategoryBreakdown = {
  items: CategoryShare[];
  total: number;
};

/** Porsi pendapatan (atau jumlah unit) tiap kategori produk. */
export function computeCategoryShares(
  orders: Order[],
  mode: TrendMode,
): CategoryBreakdown {
  const totals = new Map<string, number>();
  for (const order of orders) {
    const value = mode === "revenue" ? orderTotal(order) : order.quantity;
    totals.set(order.product, (totals.get(order.product) ?? 0) + value);
  }
  const total = [...totals.values()].reduce((sum, value) => sum + value, 0);
  const items: CategoryShare[] = [...totals.entries()]
    .map(([name, value]) => ({
      name,
      value,
      share: total > 0 ? value / total : 0,
    }))
    .sort((a, b) => b.value - a.value);
  return { items, total };
}

export type OrderTypeBreakdown = {
  regular: number;
  custom: number;
  total: number;
};

/** Nominal perbandingan pesanan reguler (tanpa batch) vs custom (dari batch). */
export function computeOrderTypeBreakdown(orders: Order[]): OrderTypeBreakdown {
  let regular = 0;
  let custom = 0;
  for (const order of orders) {
    if (order.batch) custom += orderTotal(order);
    else regular += orderTotal(order);
  }
  return { regular, custom, total: regular + custom };
}

// ---------------------------------------------------------------------------
// Metode pembayaran
// ---------------------------------------------------------------------------

export type PaymentMethodStat = {
  method: string;
  count: number;
};

export function computePaymentMethodStats(orders: Order[]): PaymentMethodStat[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    let method: string;
    if (order.proofImage && order.dp > 0) {
      method = "Transfer terverifikasi";
    } else if (order.dp > 0) {
      method = "DP tercatat";
    } else {
      method = "Menunggu verifikasi";
    }
    counts.set(method, (counts.get(method) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([method, count]) => ({ method, count }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Tagihan jatuh tempo
// ---------------------------------------------------------------------------

export type DueInvoice = {
  order: Order;
  remaining: number;
  days: number;
};

/** Pesanan aktif berjalan dengan sisa tagihan, terurut dari paling lama menunggu. */
export function computeDueInvoices(
  orders: Order[],
  now: number,
): DueInvoice[] {
  return orders
    .filter((order) => !isCompletedOrder(order))
    .filter((order) => remainingBalance(order) > 0)
    .map((order) => ({
      order,
      remaining: remainingBalance(order),
      days: daysSince(order.updatedAt, now),
    }))
    .sort((a, b) => b.days - a.days || b.remaining - a.remaining);
}

// ---------------------------------------------------------------------------
// Perbandingan KPI
// ---------------------------------------------------------------------------

/** Teks perbandingan terhadap periode sebelumnya, atau null bila tidak ada data sebelumnya. */
export function comparisonText(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}% vs periode sebelumnya`;
}

// ---------------------------------------------------------------------------
// Proyeksi omzet (dihitung lokal, tanpa API eksternal)
// ---------------------------------------------------------------------------

export type RevenueProjection = {
  daysAnalyzed: number;
  recordedRevenue: number;
  dailyAverage: number;
  projected30Days: number;
  outstanding: number;
  potentialTotal: number;
  growthText: string | null;
  note: string;
};

/**
 * Proyeksi 30 hari dari rata-rata omzet harian pada rentang yang dipilih.
 * Sisa tagihan aktif ditampilkan terpisah sebagai potensi tambahan.
 */
export function computeRevenueProjection(
  orders: Order[],
  previousOrders: Order[],
  rangeKey: DashboardRangeKey,
  now: number,
): RevenueProjection {
  const recordedRevenue = totalOrderValue(orders);

  let daysAnalyzed: number;
  if (rangeKey === "session") {
    const timestamps = orders
      .map((order) => new Date(order.createdAt).getTime())
      .filter((time) => Number.isFinite(time));
    const earliest = timestamps.length > 0 ? Math.min(...timestamps) : now;
    daysAnalyzed = Math.max(1, Math.ceil((now - earliest) / DAY_MS));
  } else {
    daysAnalyzed = rangeKey;
  }

  const dailyAverage = recordedRevenue / daysAnalyzed;
  const projected30Days = dailyAverage * 30;
  const outstanding = orders
    .filter((order) => !isCompletedOrder(order))
    .reduce((sum, order) => sum + Math.max(remainingBalance(order), 0), 0);

  const growthText =
    rangeKey !== "session" && previousOrders.length > 0
      ? comparisonText(dailyAverage, totalOrderValue(previousOrders) / rangeKey)
      : null;

  return {
    daysAnalyzed,
    recordedRevenue,
    dailyAverage,
    projected30Days,
    outstanding,
    potentialTotal: projected30Days + outstanding,
    growthText,
    note: `Dihitung lokal dari rata-rata omzet harian selama ${daysAnalyzed} hari yang dianalisis. Bukan data eksternal atau API pihak ketiga.`,
  };
}
