"use client";

import type { Order } from "@/shared/types";

/**
 * Cache lokal daftar pesanan untuk tampilan awal / saat backend sedang offline.
 * Sumber kebenaran data tetap backend (Supabase); cache ini ditimpa penuh
 * setiap sinkronisasi backend berhasil.
 */
const STORAGE_KEY = "kriyatrack.orders.v2";

/** Dipancarkan saat penulisan localStorage gagal (mis. kuota penuh). */
export const STORAGE_ERROR_EVENT = "kriyatrack:storage-error";

type StoredOrder = Omit<Order, "updatedAt"> & { updatedAt?: string };

let orders: Order[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function isOrder(value: unknown): value is StoredOrder {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<StoredOrder>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.code === "string" &&
    typeof candidate.customerName === "string" &&
    typeof candidate.status === "string" &&
    typeof candidate.createdAt === "string" &&
    Array.isArray(candidate.history)
  );
}

/** Data cache lama tanpa `updatedAt` tetap terbaca dan dilengkapi otomatis. */
function normalizeOrder(order: StoredOrder): Order {
  return {
    ...order,
    updatedAt:
      order.updatedAt ??
      order.history.at(-1)?.at ??
      order.createdAt,
  };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;

    const valid = parsed.filter(isOrder).map(normalizeOrder);
    if (valid.length > 0) {
      orders = valid;
    }
  } catch {
    // Cache lokal rusak: mulai kosong, data asli diambil ulang dari backend.
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Mode privat / kuota penuh: beri tahu dashboard lewat event.
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT));
  }
}

function commit(next: Order[]) {
  orders = next;
  persist();
  for (const listener of listeners) {
    listener();
  }
}

/** Ganti seluruh daftar order (dipakai saat sinkronisasi dari backend). */
export function replaceOrders(next: Order[]) {
  loaded = true;
  commit(next);
}

/** Sisipkan atau perbarui satu order dari backend (hasil POST/PATCH). */
export function upsertOrder(order: Order) {
  load();
  const exists = orders.some((item) => item.id === order.id);
  commit(
    exists
      ? orders.map((item) => (item.id === order.id ? order : item))
      : [order, ...orders],
  );
}

/** Hapus order dari cache lokal setelah backend mengonfirmasi penghapusan. */
export function deleteOrder(id: string): boolean {
  load();
  const exists = orders.some((item) => item.id === id);
  if (!exists) return false;
  commit(orders.filter((item) => item.id !== id));
  return true;
}

export function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot() {
  load();
  return orders;
}

const EMPTY_ORDERS: Order[] = [];

export function getServerSnapshot() {
  return EMPTY_ORDERS;
}
