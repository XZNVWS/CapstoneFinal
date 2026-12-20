import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  SESSION_COOKIE,
} from "@/features/auth/lib/session";

function backendConfig() {
  const base = (process.env.KRIYATRACK_API_BASE_URL || process.env.BACKEND_URL || "").replace(/\/+$/, "");
  const key = process.env.KRIYATRACK_API_KEY || process.env.BACKEND_API_KEY || "";
  return { base, key };
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  const { base, key } = backendConfig();

  // Best-effort revoke di backend.
  if (token && base && key) {
    try {
      await fetch(`${base}/api/v1/auth/logout`, {
        method: "POST",
        headers: { "X-API-Key": key, Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    } catch {
      // Abaikan; cookie lokal tetap dihapus.
    }
  }

  const res = NextResponse.json({ ok: true });
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: false, secure, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
