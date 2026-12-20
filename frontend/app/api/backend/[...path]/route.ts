import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  isValidSession,
} from "@/features/auth/lib/session";

const BASE_URL = process.env.KRIYATRACK_API_BASE_URL || process.env.BACKEND_URL;
const API_KEY = process.env.KRIYATRACK_API_KEY || process.env.BACKEND_API_KEY;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

type RefreshResponse = {
  status?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
};

type RefreshedTokens = {
  access: string;
  refresh: string;
  expiresIn: number;
};

async function tryRefresh(
  baseUrl: string,
  apiKey: string,
  refreshToken: string,
): Promise<RefreshedTokens | null> {
  try {
    const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as RefreshResponse | null;
    const access = json?.data?.access_token;
    if (!res.ok || json?.status !== "success" || !access) return null;
    return {
      access,
      refresh: json.data?.refresh_token || refreshToken,
      expiresIn: Number(json.data?.expires_in) || 3600,
    };
  } catch {
    return null;
  }
}

function applyRefreshedCookies(res: NextResponse, tokens: RefreshedTokens) {
  const secure = process.env.NODE_ENV === "production";
  // Access token berumur pendek (mengikuti expires_in); refresh token 30 hari.
  res.cookies.set(ACCESS_COOKIE, tokens.access, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, tokens.expiresIn),
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refresh, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_MAX_AGE,
  });
}

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  // Hanya sesi login valid yang boleh memakai proxy ber-API key ini.
  if (!isValidSession(req.cookies)) {
    return NextResponse.json(
      { status: "error", message: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  if (!BASE_URL || !API_KEY) {
    return NextResponse.json(
      { status: "error", message: "Konfigurasi backend belum lengkap (cek env)." },
      { status: 500 },
    );
  }

  const baseUrl = BASE_URL.replace(/\/+$/, "");
  const { path } = await params;
  const joined = path.join("/");

  // Biar gampang: /api/backend/orders -> /api/v1/orders
  // dan /api/backend/api/v1/orders tetap jalan apa adanya.
  const normalized = joined.startsWith("api/") ? joined : `api/v1/${joined}`;
  const target = `${baseUrl}/${normalized}${req.nextUrl.search}`;

  const headers: Record<string, string> = {
    "X-API-Key": API_KEY,
    Accept: "application/json",
  };

  // Teruskan Authorization: Bearer (dari client/proxy caller) atau ambil dari cookie HttpOnly.
  const incomingAuth = req.headers.get("authorization");
  const cookieToken = req.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (incomingAuth) {
    headers["Authorization"] = incomingAuth;
  } else if (cookieToken) {
    headers["Authorization"] = `Bearer ${cookieToken}`;
  }

  const contentType = req.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  let requestBody: string | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    requestBody = await req.text();
  }

  function buildInit(authHeader?: string): RequestInit {
    const nextHeaders = authHeader
      ? { ...headers, Authorization: authHeader }
      : headers;
    return {
      method: req.method,
      headers: nextHeaders,
      cache: "no-store",
      ...(requestBody !== undefined ? { body: requestBody } : {}),
    };
  }

  try {
    let res = await fetch(target, buildInit());
    let refreshed: RefreshedTokens | null = null;

    // Token access kedaluwarsa (1 jam): coba refresh sekali lalu ulangi permintaan.
    const isAuthPath = normalized.startsWith("api/v1/auth/");
    if (res.status === 401 && !isAuthPath && !incomingAuth && refreshToken) {
      refreshed = await tryRefresh(baseUrl, API_KEY, refreshToken);
      if (refreshed) {
        res = await fetch(
          target,
          buildInit(`Bearer ${refreshed.access}`),
        );
      }
    }

    const text = await res.text();
    const responseContentType = res.headers.get("content-type") ?? "application/json";
    const out = new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": responseContentType },
    });
    if (refreshed) applyRefreshedCookies(out, refreshed);
    return out;
  } catch {
    return NextResponse.json(
      { status: "error", message: "Gagal menghubungi backend KriyaTrack." },
      { status: 502 },
    );
  }
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
