"use client";

import type { Order } from "@/shared/types";

const STORAGE_KEY = "kriyatrack.deleted-orders.v1";
const MAX_RECORDS = 100;

export type DeletedOrderRecord = {
  /** Snapshot pesanan tepat sebelum dihapus dari backend. */
  order: Order;
  deletedAt: string;
  /** Email pengguna yang menghapus (bila cookie sesi tersedia). */
  deletedBy?: string;
};

let records: DeletedOrderRecord[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function isRecord(value: unknown): value is DeletedOrderRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<DeletedOrderRecord>;
  const order = record.order as Partial<Order> | undefined;
  return (
    typeof record.deletedAt === "string" &&
    Boolean(order) &&
    typeof order?.id === "string" &&
    typeof order?.code === "string" &&
    typeof order?.customerName === "string" &&
    typeof order?.status === "string"
  );
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    records = parsed.filter(isRecord).slice(0, MAX_RECORDS);
  } catch {
    // Arsip lokal rusak: mulai dari daftar kosong.
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Mode privat / kuota penuh: arsip tetap ada di memori sesi ini.
  }
}

function commit(next: DeletedOrderRecord[]) {
  records = next;
  persist();
  for (const listener of listeners) {
    listener();
  }
}

/** Simpan snapshot pesanan yang baru saja dihapus (best-effort, lokal browser). */
export function addDeletedOrder(order: Order, deletedBy?: string) {
  load();
  let snapshot: Order;
  try {
    snapshot = JSON.parse(JSON.stringify(order)) as Order;
  } catch {
    snapshot = { ...order };
  }
  const record: DeletedOrderRecord = {
    order: snapshot,
    deletedAt: new Date().toISOString(),
    ...(deletedBy ? { deletedBy } : {}),
  };
  commit([record, ...records].slice(0, MAX_RECORDS));
}

export function clearDeletedOrders() {
  load();
  commit([]);
}

export function subscribeDeletedOrders(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDeletedOrdersSnapshot() {
  load();
  return records;
}

const EMPTY_RECORDS: DeletedOrderRecord[] = [];

export function getDeletedOrdersServerSnapshot() {
  return EMPTY_RECORDS;
}
