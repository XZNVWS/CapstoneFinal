import { NextResponse, type NextRequest } from "next/server";
import { getBatchBySlug } from "@/features/batches/server/batches";
import {
  isBatchSubmissionBody,
  parseBatchSubmission,
  parsePublicPayload,
  resolveBatchSubmission,
} from "@/features/public-form/lib/submission-validation";
import type { PublicOrderPayload } from "@/shared/types";

type BeOrderResponse = {
  status?: string;
  message?: string;
  errors?: Record<string, unknown> | unknown[];
  data?: {
    id?: unknown;
    order_code?: unknown;
  };
};

type ForwardResult =
  | { ok: true; id: string; reference: string }
  | {
      ok: false;
      status: number;
      message: string;
      errors?: Record<string, string>;
    };

const NO_STORE = { "Cache-Control": "no-store" } as const;

function pickFieldErrors(value: BeOrderResponse["errors"]): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0,
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * Teruskan pengajuan form publik ke backend sebagai pesanan baru.
 * Backend adalah satu-satunya sumber data; tidak ada fallback file lokal,
 * karena filesystem serverless tidak persisten.
 */
async function forwardToBackend(payload: PublicOrderPayload): Promise<ForwardResult> {
  const base = (process.env.KRIYATRACK_API_BASE_URL || process.env.BACKEND_URL || "").replace(/\/+$/, "");
  const key = process.env.KRIYATRACK_API_KEY || process.env.BACKEND_API_KEY || "";
  if (!base || !key) {
    return {
      ok: false,
      status: 503,
      message: "Layanan pesanan belum dikonfigurasi di server.",
    };
  }

  const body = {
    customer_name: payload.customerName,
    contact: payload.contact,
    product_name: payload.product,
    size: payload.size || "",
    color: payload.color || "",
    notes: payload.notes || payload.variant || "",
    quantity: payload.quantity,
    unit_price: payload.unitPrice,
    dp_amount: payload.dp || 0,
    shipping_address: payload.shippingAddress || "",
  };

  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": key },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      message: "Tidak dapat terhubung ke server pesanan. Coba lagi sebentar.",
    };
  }

  const json = (await res.json().catch(() => null)) as BeOrderResponse | null;
  if (!res.ok || !json || json.status !== "success") {
    const status = res.status >= 400 && res.status < 500 ? res.status : 502;
    return {
      ok: false,
      status,
      message: json?.message || "Pesanan gagal disimpan di server. Coba lagi.",
      errors: pickFieldErrors(json?.errors),
    };
  }

  const data = json.data ?? {};
  return {
    ok: true,
    id: String(data.id ?? ""),
    reference: String(data.order_code ?? ""),
  };
}

/** Dipakai form publik: terbuka tanpa sesi, tetapi isi & harga divalidasi di server. */
export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 4_000_000) {
    return NextResponse.json(
      { ok: false, message: "Data pesanan terlalu besar." },
      { status: 413, headers: NO_STORE },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Format permintaan tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    let payload: PublicOrderPayload;

    if (isBatchSubmissionBody(body)) {
      const parsed = parseBatchSubmission(body);

      if (!parsed.ok) {
        return NextResponse.json(
          { ok: false, message: parsed.message, errors: parsed.errors },
          { status: 422, headers: NO_STORE },
        );
      }

      const batch = await getBatchBySlug(parsed.input.batchSlug);
      const resolved = resolveBatchSubmission(batch, parsed.input);

      if (!resolved.ok) {
        return NextResponse.json(
          {
            ok: false,
            message: resolved.message,
            errors: resolved.errors,
          },
          { status: resolved.status, headers: NO_STORE },
        );
      }

      payload = resolved.payload;
    } else {
      const parsed = await parsePublicPayload(body);

      if (!parsed.ok) {
        return NextResponse.json(
          { ok: false, message: parsed.message, errors: parsed.errors },
          { status: 422, headers: NO_STORE },
        );
      }

      payload = parsed.payload;
    }

    const be = await forwardToBackend(payload);
    if (!be.ok) {
      return NextResponse.json(
        {
          ok: false,
          message: be.message,
          ...(be.errors ? { errors: be.errors } : {}),
        },
        { status: be.status, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { ok: true, id: be.id, reference: be.reference, backend: "saved" },
      { status: 201, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Pengajuan belum bisa disimpan di server. Coba lagi atau hubungi kami lewat chat.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
