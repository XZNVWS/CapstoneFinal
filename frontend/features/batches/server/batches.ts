import type { OrderBatch } from "@/shared/types";

function apiBase(): string {
  // Ambil dari env Next.js (server-side), atau fallback ke url yang sudah ada
  const be = (typeof window === "undefined"
    ? process.env.BACKEND_URL || process.env.KRIYATRACK_API_BASE_URL || ""
    : undefined) as string;
  return be;
}

function headers(): Record<string, string> {
  const key = typeof window === "undefined"
    ? process.env.KRIYATRACK_API_KEY || process.env.BACKEND_API_KEY || ""
    : "";
  return { "Content-Type": "application/json", ...(key ? { "X-API-Key": key } : {} ) };
}

export async function listBatches(): Promise<OrderBatch[]> {
  const base = apiBase();
  if (!base) return [];
  const res = await fetch(base + "/api/v1/batches", {
    method: "GET",
    headers: headers(),
    cache: "no-store",
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") return [];
  return json.data ?? [];
}

export async function getBatchBySlug(slug: string): Promise<OrderBatch | null> {
  const base = apiBase();
  if (!base) return null;
  const res = await fetch(base + `/api/v1/public/batches/${slug}`, {
    method: "GET",
    headers: headers(),
    cache: "no-store",
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") return null;
  return json.data ?? null;
}

export async function getBatchById(id: string): Promise<OrderBatch | null> {
  const base = apiBase();
  if (!base) return null;
  const res = await fetch(base + `/api/v1/batches/${id}`, {
    method: "GET",
    headers: headers(),
    cache: "no-store",
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") return null;
  return json.data ?? null;
}

export async function createBatch(draft: Record<string, unknown>): Promise<OrderBatch> {
  const base = apiBase();
  if (!base) throw new Error("BACKEND_URL not configured");
  const res = await fetch(base + "/api/v1/batches", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(draft),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") throw new Error("Gagal membuat batch di BE");
  return json.data ?? {};
}

export async function updateBatch(id: string, draft: Record<string, unknown>): Promise<OrderBatch | null> {
  const base = apiBase();
  if (!base) throw new Error("BACKEND_URL not configured");
  const res = await fetch(base + `/api/v1/batches/${id}`, {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(draft),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") return null;
  return json.data ?? null;
}

export async function deleteBatch(id: string): Promise<boolean> {
  const base = apiBase();
  if (!base) return false;
  const res = await fetch(base + `/api/v1/batches/${id}`, {
    method: "DELETE",
    headers: headers(),
    cache: "no-store",
  });
  const json = (await res.json()).catch(() => null);
  if (!res.ok || !json || json.status !== "success") return false;
  return true;
}