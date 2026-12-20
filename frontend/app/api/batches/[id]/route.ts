import { NextResponse, type NextRequest } from "next/server";
import { isValidSession } from "@/features/auth/lib/session";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type BatchContext = { params: Promise<{ id: string }> };

/** Ambil atau update/hapus batch berdasarkan id (UUID) atau slug. */
export async function GET(request: NextRequest, context: BatchContext) {
  const session = isValidSession(request.cookies);
  const { id } = await context.params;

  try {
    const target = session
      ? `/api/v1/batches/${id}`
      : `/api/v1/public/batches/${id}`;

    const base = process.env.KRIYATRACK_API_BASE_URL || "";
    const key = process.env.KRIYATRACK_API_KEY || "";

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
        { ok: false, message: json?.message || "Batch gagal dibaca." },
        { status, headers: NO_STORE }
      );
    }

    if (json.status === "success") {
      return NextResponse.json({ ok: true, batch: json.data }, { headers: NO_STORE });
    }

    return NextResponse.json(
      { ok: false, message: json.message || "Unknown BE response" },
      { status: 502, headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Tidak dapat menghubungi server batch." },
      { status: 502, headers: NO_STORE }
    );
  }
}

export async function PATCH(request: NextRequest, context: BatchContext) {
  if (!isValidSession(request.cookies)) {
    return NextResponse.json(
      { ok: false, message: "Sesi tidak valid." },
      { status: 401, headers: NO_STORE },
    );
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Format permintaan tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  const base = process.env.KRIYATRACK_API_BASE_URL || "";
  const key = process.env.KRIYATRACK_API_KEY || "";
  const session = isValidSession(request.cookies);

  try {
    const beRes = await fetch(base + `/api/v1/batches/${id}`, {
      method: "PATCH",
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
        { ok: false, message: json?.message || "Perubahan batch gagal disimpan." },
        { status, headers: NO_STORE }
      );
    }

    return NextResponse.json({ ok: true, batch: json.data }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Perubahan batch gagal disimpan. Coba lagi." },
      { status: 502, headers: NO_STORE }
    );
  }
}

export async function DELETE(request: NextRequest, context: BatchContext) {
  if (!isValidSession(request.cookies)) {
    return NextResponse.json(
      { ok: false, message: "Sesi tidak valid." },
      { status: 401, headers: NO_STORE },
    );
  }

  const { id } = await context.params;

  try {
    const base = process.env.KRIYATRACK_API_BASE_URL || "";
    const key = process.env.KRIYATRACK_API_KEY || "";

    const beRes = await fetch(base + `/api/v1/batches/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": key,
      },
      cache: "no-store",
    });

    const json = await beRes.json().catch(() => null);
    if (!beRes.ok || !json || json.status !== "success") {
      const status = beRes.status >= 400 && beRes.status < 500 ? beRes.status : 502;
      return NextResponse.json(
        { ok: false, message: json?.message || "Batch gagal dihapus." },
        { status, headers: NO_STORE }
      );
    }

    return NextResponse.json({ ok: true, removed: true }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Batch gagal dihapus. Coba lagi." },
      { status: 502, headers: NO_STORE }
    );
  }
}
