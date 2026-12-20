"use client";

import { completedAt, orderTotal, remainingBalance } from "@/features/orders/lib/orders";
import type { Order } from "@/shared/types";

function escapeCsvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportOrdersCsv(orders: Order[], filename: string): void {
  const headers = [
    "Kode PO",
    "Sesi",
    "Pelanggan",
    "Kontak",
    "Produk",
    "Varian",
    "Kuantitas",
    "Harga Satuan",
    "Total",
    "DP / Terbayar",
    "Sisa Tagihan",
    "Status",
    "Alamat Pengiriman",
    "Catatan",
    "Tanggal Dibuat",
    "Tanggal Selesai",
  ];

  const rows = orders.map((order) => [
    order.code,
    order.session,
    order.customerName,
    order.contact,
    order.product,
    order.variant || "-",
    order.quantity,
    order.unitPrice,
    orderTotal(order),
    order.dp,
    remainingBalance(order),
    order.status,
    order.shippingAddress,
    order.notes ?? "-",
    order.createdAt,
    order.status === "Selesai" ? completedAt(order) : "-",
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");

  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
