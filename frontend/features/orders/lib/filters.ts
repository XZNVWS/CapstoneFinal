import { completedAt, orderTotal } from "@/features/orders/lib/orders";
import {
  COMPLETED_STATUS,
  ORDER_STATUSES,
  type DateRangeFilter,
  type Order,
  type OrderFilterState,
  type OrderSortKey,
  type OrderStatusFilter,
} from "@/shared/types";

export const DEFAULT_ORDER_FILTERS: OrderFilterState = {
  status: "Semua",
  query: "",
  dateRange: { from: "", to: "" },
  sort: "newest",
};

export const EMPTY_DATE_RANGE: DateRangeFilter = { from: "", to: "" };

export const SORT_OPTIONS: ReadonlyArray<{
  value: OrderSortKey;
  label: string;
}> = [
  { value: "newest", label: "Terbaru" },
  { value: "oldest", label: "Terlama" },
  { value: "value-desc", label: "Nilai tertinggi" },
  { value: "value-asc", label: "Nilai terendah" },
];

/** Input datetime-local tanpa detik tetap valid; nilainya dibaca sebagai waktu lokal. */
function parseBoundary(value: string, endOfDay: boolean): number | null {
  if (!value.trim()) return null;
  const parsed = new Date(value).getTime();
  if (!Number.isFinite(parsed)) return null;

  if (endOfDay && value.length <= 10) {
    return parsed + 24 * 60 * 60 * 1000 - 1;
  }

  return parsed;
}

function matchesQuery(order: Order, needle: string): boolean {
  if (!needle) return true;
  return (
    order.customerName.toLowerCase().includes(needle) ||
    order.product.toLowerCase().includes(needle) ||
    order.variant.toLowerCase().includes(needle) ||
    order.code.toLowerCase().includes(needle) ||
    order.contact.toLowerCase().includes(needle)
  );
}

function sortOrders(orders: Order[], sort: OrderSortKey): Order[] {
  const sorted = [...orders];

  switch (sort) {
    case "oldest":
      return sorted.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
    case "value-desc":
      return sorted.sort((a, b) => orderTotal(b) - orderTotal(a));
    case "value-asc":
      return sorted.sort((a, b) => orderTotal(a) - orderTotal(b));
    case "newest":
    default:
      return sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }
}

export function filterOrders(
  orders: Order[],
  filters: OrderFilterState,
): Order[] {
  const needle = filters.query.trim().toLowerCase();
  const from = parseBoundary(filters.dateRange.from, false);
  const to = parseBoundary(filters.dateRange.to, true);

  const matched = orders.filter((order) => {
    if (filters.status !== "Semua" && order.status !== filters.status) {
      return false;
    }
    if (!matchesQuery(order, needle)) return false;

    const created = new Date(order.createdAt).getTime();
    if (from !== null && created < from) return false;
    if (to !== null && created > to) return false;

    return true;
  });

  return sortOrders(matched, filters.sort);
}

export function countByStatus(
  orders: Order[],
): ReadonlyMap<OrderStatusFilter, number> {
  const map = new Map<OrderStatusFilter, number>([["Semua", orders.length]]);

  for (const status of ORDER_STATUSES) {
    map.set(status, 0);
  }
  for (const order of orders) {
    map.set(order.status, (map.get(order.status) ?? 0) + 1);
  }

  return map;
}

export function hasActiveFilter(filters: OrderFilterState): boolean {
  return (
    filters.status !== "Semua" ||
    filters.query.trim().length > 0 ||
    filters.dateRange.from.length > 0 ||
    filters.dateRange.to.length > 0
  );
}

/**
 * Riwayat memakai tanggal selesai (entri status "Selesai"), bukan tanggal
 * pesanan dibuat, agar filter periode sesuai kapan pekerjaan benar-benar tuntas.
 */
export function filterCompletedOrders(
  orders: Order[],
  filters: OrderFilterState,
): Order[] {
  const needle = filters.query.trim().toLowerCase();
  const from = parseBoundary(filters.dateRange.from, false);
  const to = parseBoundary(filters.dateRange.to, true);

  return orders
    .filter((order) => order.status === COMPLETED_STATUS)
    .filter((order) => matchesQuery(order, needle))
    .filter((order) => {
      const finished = new Date(completedAt(order)).getTime();
      if (from !== null && finished < from) return false;
      if (to !== null && finished > to) return false;
      return true;
    })
    .sort(
      (a, b) =>
        new Date(completedAt(b)).getTime() -
        new Date(completedAt(a)).getTime(),
    );
}
