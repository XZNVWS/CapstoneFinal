import { NextResponse, type NextRequest } from "next/server";
import { isValidSession } from "@/features/auth/lib/session";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * GET publik: hanya batch `open` (via /api/v1/public/batches),
 * GET admin: semua batch (via /api/v1/batches).
 * POST, PATCH, DELETE: butuh sesi pemilik yang valid.
 */
export async function GET(request: NextRequest) {
  // Forward ke BE: publik ke /api/v1/public/batches, admin ke /api/v1/batches.
  const base = process.env.KRIYATRACK_API_BASE_URL || "";
  const key = process.env.KRIYATRACK_API_KEY || "";

  // Jika ada session valid, ini admin; jika tidak, layani sebagai publik.
  const session = isValidSession(request.cookies);
  const search = request.nextUrl.search;
  const target = session
    ? `/api/v1/batches${search}`
    : `/api/v1/public/batches${search}`;

  try {
    const beRes = await fetch(base + target, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "X-API-Key": key } : {}),
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
      },
      cache: "no-store",
    });

    const json = await beRes.json().catch(() => null);
    if (!beRes.ok || !json) {
      const status = beRes.status >= 400 && beRes.status < 500 ? beRes.status : 502;
      return NextResponse.json(
        { ok: false, message: json?.message || "Daftar batch gagal dibaca dari backend." },
        { status, headers: NO_STORE }
      );
    }

    // Map respons BE {status:"success", data} ke format FE {ok:true, ...}
    if (json.status === "success") {
      if (Array.isArray(json.data)) {
        return NextResponse.json({ ok: true, batches: json.data }, { headers: NO_STORE });
      }
      return NextResponse.json({ ok: true, batch: json.data }, { headers: NO_STORE });
    }

    return NextResponse.json({ ok: false, message: json.message || "Unknown BE response" }, { status: 502, headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Tidak dapat menghubungi server batch." },
      { status: 502, headers: NO_STORE }
    );
  }
}

/** Membuat batch baru; hanya untuk sesi pemilik. */
export async function POST(request: NextRequest) {
  if (!isValidSession(request.cookies)) {
    return NextResponse.json(
      { ok: false, message: "Sesi tidak valid." },
      { status: 401, headers: NO_STORE },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 500_000) {
    return NextResponse.json(
      { ok: false, message: "Data batch terlalu besar." },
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

  // Forward ke BE
  const base = process.env.KRIYATRACK_API_BASE_URL || "";
  const key = process.env.KRIYATRACK_API_KEY || "";
  const session = isValidSession(request.cookies);

  try {
    const beRes = await fetch(base + "/api/v1/batches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": key,
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });

    const json = await beRes.json().catch(() => null);
    if (!beRes.ok || !json || json.status !== "success") {
      const status = beRes.status >= 400 && beRes.status < 500 ? beRes.status : 502;
      return NextResponse.json(
        { ok: false, message: json?.message || "Batch gagal dibuat di backend." },
        { status, headers: NO_STORE }
      );
    }

    return NextResponse.json({ ok: true, batch: json.data }, { status: 201, headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Batch gagal dibuat. Coba lagi." },
      { status: 502, headers: NO_STORE }
    );
  }
}
