import { remainingBalance } from "@/features/orders/lib/orders";
import type { Order } from "@/shared/types";

export type AlertSeverity = "critical" | "warning" | "info";

export type OrderAlert = {
  id: string;
  severity: AlertSeverity;
  title: string;
  description: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  actionLabel: string;
  actionHref: string;
  /** Dipakai untuk mengurutkan alert dari yang paling mendesak. */
  sortWeight: number;
};

const SEVERITY_WEIGHT: Record<AlertSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(iso: string, now: number): number {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 0;
  return Math.max(0, Math.floor((now - time) / DAY_MS));
}

function detailHref(orderId: string) {
  return `/pelacakan/${orderId}`;
}

function makeAlert(
  order: Order,
  severity: AlertSeverity,
  title: string,
  description: string,
  ageDays: number,
): OrderAlert {
  return {
    id: `${order.id}-${severity}-${title}`,
    severity,
    title,
    description,
    orderId: order.id,
    orderCode: order.code,
    customerName: order.customerName,
    actionLabel: "Buka pesanan",
    actionHref: detailHref(order.id),
    sortWeight: SEVERITY_WEIGHT[severity] * 1000 + Math.min(ageDays, 999),
  };
}

/**
 * Alert diturunkan langsung dari data pesanan, bukan disimpan terpisah.
 * Begitu pesanan diperbarui atau dilunasi, alert terkait otomatis hilang.
 * Setiap pesanan maksimal menghasilkan satu alert paling relevan.
 */
export function buildOrderAlerts(
  orders: Order[],
  now: number = Date.now(),
): OrderAlert[] {
  const alerts: OrderAlert[] = [];

  for (const order of orders) {
    if (order.status === "Selesai") continue;

    const remaining = remainingBalance(order);
    const age = daysSince(order.updatedAt, now);

    if (order.status === "Siap Kirim" && remaining > 0) {
      alerts.push(
        makeAlert(
          order,
          "critical",
          "Siap kirim tetapi belum lunas",
          `Sisa pembayaran pesanan ini masih ada. Tahan pengiriman sampai pelunasan tercatat.`,
          age,
        ),
      );
      continue;
    }

    if (remaining > 0 && age >= 3) {
      alerts.push(
        makeAlert(
          order,
          "warning",
          `Belum lunas ${age} hari`,
          `Status ${order.status} tidak berubah sejak ${age} hari lalu dan sisa tagihan belum Rp 0.`,
          age,
        ),
      );
      continue;
    }

    if (order.status === "DP" && age >= 2) {
      alerts.push(
        makeAlert(
          order,
          "warning",
          "DP belum diproses",
          `Pesanan sudah ${age} hari di status DP. Segera mulai produksi atau konfirmasi ke pelanggan.`,
          age,
        ),
      );
      continue;
    }

    if (order.status === "Produksi" && age >= 7) {
      alerts.push(
        makeAlert(
          order,
          "warning",
          "Produksi berjalan lama",
          `Pesanan sudah ${age} hari di status Produksi. Periksa progres pengerjaan.`,
          age,
        ),
      );
      continue;
    }

    if (order.status === "Pelunasan" && age >= 3) {
      alerts.push(
        makeAlert(
          order,
          "warning",
          "Menunggu pelunasan",
          `Pesanan menunggu pelunasan selama ${age} hari. Kirim pengingat ke pelanggan.`,
          age,
        ),
      );
      continue;
    }

    if (order.status === "Siap Kirim") {
      alerts.push(
        makeAlert(
          order,
          "info",
          "Siap dikirim",
          `Pesanan sudah lunas dan menunggu diserahkan ke pelanggan selama ${age} hari.`,
          age,
        ),
      );
    }
  }

  return alerts.sort((a, b) => a.sortWeight - b.sortWeight);
}

export function countAlertsBySeverity(
  alerts: OrderAlert[],
): Record<AlertSeverity, number> {
  const counts: Record<AlertSeverity, number> = {
    critical: 0,
    warning: 0,
    info: 0,
  };

  for (const alert of alerts) {
    counts[alert.severity] += 1;
  }

  return counts;
}
