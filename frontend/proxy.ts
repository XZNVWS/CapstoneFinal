import { NextResponse, type NextRequest } from "next/server";
import { isValidSession } from "@/features/auth/lib/session";

export function proxy(request: NextRequest) {
  if (isValidSession(request.cookies)) {
    return NextResponse.next();
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/batch/:path*",
    "/pesanan/:path*",
    "/pelacakan/:path*",
    "/riwayat/:path*",
    "/alert/:path*",
    "/pengaturan/:path*",
    "/prediksi/:path*",
  ],
};
