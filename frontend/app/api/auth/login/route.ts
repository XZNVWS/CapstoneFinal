import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  SESSION_COOKIE,
} from "@/features/auth/lib/session";

const UPSTREAM_TIMEOUT_MS = 15_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type LoginBody = {
  email?: string;
  identifier?: string;
  password?: string;
  remember?: boolean;
};

type UpstreamLoginResponse = {
  status?: string;
  message?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: {
      email?: string;
      role?: string;
    };
  };
};

function backendConfig() {
  const base = (process.env.KRIYATRACK_API_BASE_URL || process.env.BACKEND_URL || "").replace(/\/+$/, "");
  const key = process.env.KRIYATRACK_API_KEY || process.env.BACKEND_API_KEY || "";
  return { base, key };
}

export async function POST(request: NextRequest) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ ok: false, message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const email = String(body.email ?? body.identifier ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const remember = body.remember !== false;

  if (!email || !password) {
    return NextResponse.json({ ok: false, message: "Email dan password wajib diisi." }, { status: 400 });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ ok: false, message: "Format email tidak valid." }, { status: 400 });
  }

  const { base, key } = backendConfig();
  if (!base || !key) {
    return NextResponse.json({ ok: false, message: "Konfigurasi backend belum lengkap." }, { status: 503 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": key },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Tidak dapat terhubung ke server autentikasi. Coba lagi." },
      { status: 502 },
    );
  }

  const json = (await upstream.json().catch(() => null)) as UpstreamLoginResponse | null;
  if (!upstream.ok || !json || json.status !== "success") {
    let message = "Email atau password salah.";
    let status = 401;

    if (upstream.status === 429) {
      message = "Terlalu banyak percobaan masuk. Tunggu sebentar lalu coba lagi.";
      status = 429;
    } else if (upstream.status === 503) {
      message = "Layanan autentikasi belum dikonfigurasi di server.";
      status = 503;
    } else if (upstream.status >= 500) {
      message = "Server autentikasi sedang bermasalah. Coba lagi.";
      status = 502;
    } else if (upstream.status === 400 && json?.message) {
      message = json.message;
      status = 400;
    }

    return NextResponse.json({ ok: false, message }, { status });
  }

  const data = json.data ?? {};
  const access = String(data.access_token ?? "");
  const refresh = String(data.refresh_token ?? "");
  if (!access) {
    return NextResponse.json(
      {
        ok: false,
        message: "Respons autentikasi server tidak lengkap. Coba lagi.",
      },
      { status: 502 },
    );
  }
  const user = data.user ?? {};
  const identity = String(user.email || email).toLowerCase();
  const maxAge = remember ? 60 * 60 * 24 * 30 : undefined;

  const res = NextResponse.json({
    ok: true,
    identity,
    user: { email: identity, role: user.role || "user" },
  });

  const secure = process.env.NODE_ENV === "production";
  if (access) {
    res.cookies.set(ACCESS_COOKIE, access, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      ...(maxAge ? { maxAge } : {}),
    });
  }
  if (refresh) {
    res.cookies.set(REFRESH_COOKIE, refresh, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      ...(maxAge ? { maxAge } : {}),
    });
  }
  // Cookie sesi untuk guard FE. Sengaja non-HttpOnly agar bisa dibaca/dihapus
  // oleh startSession/endSession di browser.
  res.cookies.set(SESSION_COOKIE, identity, {
    httpOnly: false,
    secure,
    sameSite: "lax",
    path: "/",
    ...(maxAge ? { maxAge } : {}),
  });

  return res;
}
