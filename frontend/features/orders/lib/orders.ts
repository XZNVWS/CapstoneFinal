import type { Order, OrderStatus } from "@/shared/types";
import { COMPLETED_STATUS, ORDER_STATUSES } from "@/shared/types";

export const SESSION_LABEL = "Sesi Open PO • Desember 2026";
export const SESSION_LABEL_EN = "Open PO Session • December 2026";

export function orderTotal(order: Pick<Order, "quantity" | "unitPrice">) {
  return order.quantity * order.unitPrice;
}

export function remainingBalance(
  order: Pick<Order, "quantity" | "unitPrice" | "dp">,
) {
  return Math.max(orderTotal(order) - order.dp, 0);
}

export function isFullyPaid(
  order: Pick<Order, "quantity" | "unitPrice" | "dp">,
) {
  return remainingBalance(order) === 0;
}

export function isCompletedOrder(order: Pick<Order, "status">) {
  return order.status === COMPLETED_STATUS;
}

export function nextStatus(status: OrderStatus): OrderStatus | null {
  const index = ORDER_STATUSES.indexOf(status);
  return index >= 0 && index < ORDER_STATUSES.length - 1
    ? ORDER_STATUSES[index + 1]
    : null;
}

export function statusIndex(status: OrderStatus) {
  return ORDER_STATUSES.indexOf(status);
}

/** Waktu pesanan masuk riwayat (entri status "Selesai" terakhir). */
export function completedAt(order: Pick<Order, "history" | "updatedAt">) {
  const entry = [...order.history]
    .reverse()
    .find((item) => item.status === COMPLETED_STATUS);
  return entry?.at ?? order.updatedAt;
}

export function lastHistoryEntry(order: Pick<Order, "history">) {
  return order.history[order.history.length - 1];
}
