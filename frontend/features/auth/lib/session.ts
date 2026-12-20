export const SESSION_COOKIE = "kriyatrack_session";
/** Token HttpOnly yang diset server dari respons login backend. */
export const ACCESS_COOKIE = "kt_access_token";
/** Refresh token HttpOnly untuk memperpanjang sesi. */
export const REFRESH_COOKIE = "kt_refresh_token";
export const DEFAULT_IDENTITY = "pemilik";
export const SESSION_IDENTITY_KEY = "kriyatrack.identity";

const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

/**
 * Sesi dianggap valid hanya jika cookie penanda sesi ada DAN server pernah
 * menyetel token HttpOnly (access atau refresh). Cookie penanda saja tidak cukup
 * karena bisa ditulis manual dari browser.
 */
export function isValidSession(cookies: CookieReader) {
  const session = cookies.get(SESSION_COOKIE)?.value?.trim();
  if (!session) return false;
  const access = cookies.get(ACCESS_COOKIE)?.value?.trim();
  const refresh = cookies.get(REFRESH_COOKIE)?.value?.trim();
  return Boolean(access || refresh);
}

export function startSession(
  remember: boolean,
  identity: string = DEFAULT_IDENTITY,
) {
  const normalized = identity.trim().toLowerCase() || DEFAULT_IDENTITY;
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(normalized)}`,
    "path=/",
    "samesite=lax",
  ];

  if (remember) {
    parts.push(`max-age=${REMEMBER_MAX_AGE}`);
  }

  document.cookie = parts.join("; ");

  try {
    window.localStorage.setItem(SESSION_IDENTITY_KEY, normalized);
  } catch {
    // Abaikan kegagalan penyimpanan lokal.
  }
}

export function endSession() {
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    window.localStorage.removeItem(SESSION_IDENTITY_KEY);
  } catch {
    // Abaikan kegagalan penyimpanan lokal.
  }
  // Hapus token HttpOnly di server (best-effort).
  void fetch("/api/auth/logout", { method: "POST", keepalive: true }).catch(() => {});
}

export function getSessionIdentity(): string {
  if (typeof window === "undefined") return DEFAULT_IDENTITY;
  try {
    const stored = window.localStorage.getItem(SESSION_IDENTITY_KEY);
    if (stored && stored.trim()) return stored.trim().toLowerCase();
  } catch {
    // Abaikan kegagalan pembacaan penyimpanan lokal.
  }

  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) return DEFAULT_IDENTITY;
  try {
    const value = decodeURIComponent(cookie.split("=").slice(1).join("=")).trim().toLowerCase();
    return value || DEFAULT_IDENTITY;
  } catch {
    // Cookie rusak/tidak valid: pakai identitas bawaan.
    return DEFAULT_IDENTITY;
  }
}
