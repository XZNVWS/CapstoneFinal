import type { Order, OrderStatus, StatusHistoryEntry } from "@/shared/types";

type ApiOk<T> = { status: "success"; data: T; count?: number; message?: string };
type ApiFail = { status?: "fail" | "error"; message?: string; errors?: string[] };
type JsonRecord = Record<string, unknown>;

export class BeApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "BeApiError";
    this.status = status;
  }
}

function asRecord(v: unknown): JsonRecord {
  return v && typeof v === "object" ? (v as JsonRecord) : {};
}
function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function asNumber(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function mapStatus(v: unknown): OrderStatus {
  const s = asString(v, "DP");
  if (s === "DP" || s === "Produksi" || s === "Pelunasan" || s === "Siap Kirim" || s === "Selesai") return s;
  return "DP";
}

function mapHistory(logs: unknown): StatusHistoryEntry[] {
  if (!Array.isArray(logs)) return [];
  return logs.map((item) => {
    const l = asRecord(item);
    return {
      status: mapStatus(l.new_status ?? l.status),
      at: asString(l.created_at ?? l.at, new Date().toISOString()),
      note: asString(l.note, "") || undefined,
    };
  });
}

export function mapBeOrder(raw: unknown): Order {
  const r = asRecord(raw);
  const paid = asNumber(r.paid_amount, asNumber(r.dp_amount));
  return {
    id: asString(r.id),
    code: asString(r.order_code),
    session: "Open PO",
    customerName: asString(r.customer_name),
    contact: asString(r.contact),
    product: asString(r.product_name),
    size: asString(r.size, "") || undefined,
    color: asString(r.color, "") || undefined,
    variant: asString(r.variant, asString(r.custom_spec)),
    quantity: asNumber(r.quantity, 1),
    unitPrice: asNumber(r.unit_price),
    dp: paid,
    shippingAddress: asString(r.shipping_address),
    notes: asString(r.notes, "") || undefined,
    status: mapStatus(r.status),
    createdAt: asString(r.created_at, new Date().toISOString()),
    updatedAt: asString(r.updated_at, asString(r.created_at, new Date().toISOString())),
    history: mapHistory(r.status_logs),
  };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const json = (await res.json().catch(() => null)) as (ApiOk<T> | ApiFail | null);
  if (!res.ok || !json || json.status !== "success") {
    const msg = (json as ApiFail | null)?.message || "Permintaan gagal.";
    throw new BeApiError(msg, res.status);
  }
  return (json as ApiOk<T>).data;
}

export async function fetchOrdersFromBe(): Promise<Order[]> {
  const data = await apiFetch<unknown[]>("/api/backend/api/v1/orders?status=Semua&include=history");
  return Array.isArray(data) ? data.map(mapBeOrder) : [];
}

export async function fetchOrderFromBe(id: string): Promise<Order> {
  const raw = await apiFetch<unknown>(
    `/api/backend/api/v1/orders/${encodeURIComponent(id)}`,
  );
  return mapBeOrder(raw);
}

export async function createOrderToBe(input: {
  customer_name: string; contact: string; product_name: string;
  size?: string; color?: string; notes?: string; quantity: number;
  unit_price: number; dp_amount: number; shipping_address: string;
}) {
  return apiFetch<JsonRecord>("/api/backend/api/v1/orders", { method: "POST", body: JSON.stringify(input) });
}

export type OrderUpdatePatch = Partial<{
  customerName: string;
  contact: string;
  product: string;
  size: string;
  color: string;
  notes: string;
  quantity: number;
  unitPrice: number;
  shippingAddress: string;
}>;

/** Edit detail pesanan di backend (`PATCH /api/v1/orders/:id`). */
export async function updateOrderToBe(
  id: string,
  patch: OrderUpdatePatch,
): Promise<Order> {
  const body: Record<string, string | number> = {};
  if (patch.customerName !== undefined) body.customer_name = patch.customerName.trim();
  if (patch.contact !== undefined) body.contact = patch.contact.trim();
  if (patch.product !== undefined) body.product_name = patch.product.trim();
  if (patch.size !== undefined) body.size = patch.size.trim();
  if (patch.color !== undefined) body.color = patch.color.trim();
  if (patch.notes !== undefined) body.notes = patch.notes.trim();
  if (patch.quantity !== undefined) body.quantity = patch.quantity;
  if (patch.unitPrice !== undefined) body.unit_price = patch.unitPrice;
  if (patch.shippingAddress !== undefined) {
    body.shipping_address = patch.shippingAddress.trim();
  }
  const raw = await apiFetch<unknown>(`/api/backend/api/v1/orders/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return mapBeOrder(raw);
}

export async function updateOrderStatusToBe(
  id: string,
  status: OrderStatus,
  additional_payment = 0,
  note = "",
): Promise<Order> {
  const raw = await apiFetch<unknown>(
    `/api/backend/api/v1/orders/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, additional_payment, note }),
    },
  );
  return mapBeOrder(raw);
}

/**
 * Hapus pesanan di backend (sumber kebenaran). `force` diperlukan untuk
 * pesanan berstatus Selesai (BE membalas 409 tanpa force).
 */
export async function deleteOrderFromBe(id: string, force = false): Promise<void> {
  await apiFetch<unknown>(
    `/api/backend/api/v1/orders/${encodeURIComponent(id)}${force ? "?force=true" : ""}`,
    { method: "DELETE" },
  );
}
