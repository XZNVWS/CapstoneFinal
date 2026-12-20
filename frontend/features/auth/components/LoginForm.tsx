"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertIcon,
  CheckIcon,
  MailIcon,
} from "@/shared/components/icons";
import { startSession } from "@/features/auth/lib/session";
import { setLocale, tr, useLocale } from "@/shared/lib/i18n";
import { toggleTheme, useTheme } from "@/shared/lib/theme";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Feedback = {
  type: "error" | "success";
  message: string;
};

function SunIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55" />
    </svg>
  );
}
function MoonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 109.8 9.8z" />
    </svg>
  );
}
function EyeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
      <circle cx="12" cy="12" r="2.7" />
    </svg>
  );
}
function EyeOffIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.7 6.3A11.5 11.5 0 0112 6c6.5 0 10 6 10 6a16.2 16.2 0 01-3.8 4.4M9.5 9.6A2.7 2.7 0 0012 14.7c.7 0 1.3-.3 1.8-.7M6.2 6.3C2.8 8.2 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.2-.8" />
    </svg>
  );
}
function LockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
      <path strokeLinecap="round" d="M8 10V7.5a4 4 0 118 0V10M12 14.2v2.3" />
    </svg>
  );
}
function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );
}

const INPUT_BASE =
  "h-11 w-full rounded-xl border border-[#263A50]/15 bg-[#FAF8F4] text-sm font-medium text-[#1f3044] outline-none transition placeholder:font-normal placeholder:text-[#93a1ae] focus:border-[#263A50]/50 focus:bg-white focus:ring-4 focus:ring-[#D6B978]/25 disabled:cursor-wait disabled:opacity-70 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#D6B978]/55 dark:focus:bg-white/[0.08] dark:focus:ring-[#D6B978]/15";

export function LoginForm() {
  const router = useRouter();
  const locale = useLocale();
  const theme = useTheme();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      setIsLoading(false);
      setFeedback(null);
      setPassword("");
    };
  }, []);

  function clearFeedback() {
    if (feedback) setFeedback(null);
  }

  function handlePasswordKey(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState("CapsLock"));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;
    setFeedback(null);

    const normalizedId = identifier.trim().toLowerCase();
    if (!normalizedId || !password) {
      setFeedback({
        type: "error",
        message: tr(locale, "Email dan password wajib diisi.", "Email and password are required."),
      });
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedId)) {
      setFeedback({
        type: "error",
        message: tr(locale, "Masukkan alamat email yang valid.", "Enter a valid email address."),
      });
      return;
    }

    setIsLoading(true);
    let succeeded = false;
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedId, password, remember: rememberMe }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: true; identity: string }
        | { ok: false; message?: string }
        | null;

      if (!res.ok || !data || !data.ok) {
        setFeedback({
          type: "error",
          message:
            (data && !data.ok && data.message) ||
            tr(locale, "Email atau password salah.", "Incorrect email or password."),
        });
        return;
      }

      startSession(rememberMe, data.identity);
      succeeded = true;
      setFeedback({
        type: "success",
        message: tr(
          locale,
          `Berhasil masuk sebagai ${data.identity}. Mengalihkan ke dashboard...`,
          `Signed in as ${data.identity}. Redirecting to dashboard...`,
        ),
      });
      redirectTimerRef.current = window.setTimeout(() => {
        router.replace("/dashboard");
        router.refresh();
      }, 550);
    } catch {
      setFeedback({
        type: "error",
        message: tr(
          locale,
          "Tidak dapat terhubung ke server login. Periksa koneksi lalu coba lagi.",
          "Unable to connect to login server. Check your connection and try again.",
        ),
      });
    } finally {
      if (!succeeded) setIsLoading(false);
    }
  }

  return (
    <section className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#F7F3EC] px-4 py-4 transition-colors dark:bg-[#0B121A] sm:px-8 sm:py-6 lg:px-12 xl:px-16">
      {/* Aksen garis halus sebagai pemisah, bukan ornamen dekoratif */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-[#263A50]/10 dark:bg-white/10" />

      <div className="relative z-10 mx-auto flex w-full max-w-[460px] flex-1 flex-col">
        {/* Top bar */}
        <header className="login-rise flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-white shadow-[0_10px_25px_-12px_rgba(38,58,80,0.45)] ring-1 ring-[#263A50]/10 dark:bg-[#F4F0E8] dark:ring-white/15">
              <Image
                src="/kriyatrack-k-logo-nobg.png"
                alt=""
                width={30}
                height={30}
                priority
                className="h-7 w-7 object-contain"
              />
            </span>
            <span>
              <span className="block text-[15px] font-extrabold tracking-tight text-[#263A50] dark:text-white">
                KriyaTrack
              </span>
              <span className="block text-[8.5px] font-bold uppercase tracking-[0.2em] text-[#7a8b9b] dark:text-white/45">
                by chiessewby
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center rounded-xl border border-[#263A50]/10 bg-white/70 p-0.5 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.06]"
              role="group"
              aria-label={tr(locale, "Pilih bahasa", "Choose language")}
            >
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setLocale("id");
                }}
                aria-pressed={locale === "id"}
                className={`rounded-[9px] px-2.5 py-1.5 text-[10px] font-bold transition ${
                  locale === "id"
                    ? "bg-[#263A50] text-white shadow-sm dark:bg-[#D6B978] dark:text-[#1E2E40]"
                    : "text-[#7a8b9b] hover:text-[#263A50] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setLocale("en");
                }}
                aria-pressed={locale === "en"}
                className={`rounded-[9px] px-2.5 py-1.5 text-[10px] font-bold transition ${
                  locale === "en"
                    ? "bg-[#263A50] text-white shadow-sm dark:bg-[#D6B978] dark:text-[#1E2E40]"
                    : "text-[#7a8b9b] hover:text-[#263A50] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? tr(locale, "Ganti ke mode terang", "Switch to light mode")
                  : tr(locale, "Ganti ke mode gelap", "Switch to dark mode")
              }
              title={theme === "dark" ? tr(locale, "Mode terang", "Light mode") : tr(locale, "Mode gelap", "Dark mode")}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#263A50]/10 bg-white/70 text-[#526B78] shadow-sm backdrop-blur transition hover:border-[#263A50]/20 hover:bg-white hover:text-[#263A50] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#263A50]/25 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-[#D6B978]/40"
            >
              {theme === "dark" ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main content */}
        <div className="flex flex-1 flex-col justify-center py-6 sm:py-8">
          <div className="login-rise" style={{ animationDelay: "60ms" }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#263A50]/10 bg-white/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4E6B5A] sm:text-[11px] dark:border-white/10 dark:bg-white/[0.05] dark:text-[#A9C3B0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4E6B5A] dark:bg-[#A9C3B0]" />
              {tr(locale, "Pre-order · Pembayaran · Produksi", "Pre-order · Payment · Production")}
            </span>
            <h1 className="mt-4 text-[32px] font-extrabold leading-[1.08] tracking-tight text-[#1F3044] sm:text-[38px] lg:text-[40px] xl:text-[42px] dark:text-white">
              {tr(locale, "Kelola pesanan,", "Manage orders,")}{" "}
              <span className="text-[#4E6B5A] dark:text-[#A9C3B0]">
                {tr(locale, "pantau setiap progres.", "track every step.")}
              </span>
            </h1>
            <p className="mt-3 max-w-[420px] text-[14px] font-normal leading-relaxed text-[#5f7182] sm:text-[15px] dark:text-zinc-400">
              {tr(
                locale,
                "Masuk untuk mengelola pre-order, pelunasan pembayaran, dan progres produksi chiessewby dalam satu tempat.",
                "Sign in to manage chiessewby pre-orders, payments, and production progress in one place.",
              )}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="login-rise mt-6 space-y-4 rounded-2xl border border-[#263A50]/15 bg-white p-4 shadow-[0_18px_44px_-30px_rgba(38,58,80,0.4)] sm:mt-7 sm:p-6 dark:border-white/12 dark:bg-[#111b26] dark:shadow-[0_18px_44px_-28px_rgba(0,0,0,0.85)]"
            style={{ animationDelay: "110ms" }}
            noValidate
          >
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#4e6072] dark:text-zinc-400"
              >
                {tr(locale, "Email", "Email")}
              </label>
              <div className="group relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-[#8293a3] transition-colors group-focus-within:text-[#263A50] dark:text-zinc-500 dark:group-focus-within:text-[#D6B978]">
                  <MailIcon className="h-[17px] w-[17px]" />
                </span>
                <input
                  id="identifier"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={tr(locale, "nama@chiessewby.com", "name@chiessewby.com")}
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    clearFeedback();
                  }}
                  disabled={isLoading}
                  aria-describedby={feedback ? "login-feedback" : undefined}
                  className={`${INPUT_BASE} pl-11 pr-3.5`}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="password"
                  className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#4e6072] dark:text-zinc-400"
                >
                  Password
                </label>
                {capsLockOn && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    {tr(locale, "Caps Lock aktif", "Caps Lock is on")}
                  </span>
                )}
              </div>
              <div className="group relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-[#8293a3] transition-colors group-focus-within:text-[#263A50] dark:text-zinc-500 dark:group-focus-within:text-[#D6B978]">
                  <LockIcon className="h-[17px] w-[17px]" />
                </span>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={tr(locale, "Masukkan password", "Enter password")}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFeedback();
                  }}
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  onBlur={() => setCapsLockOn(false)}
                  disabled={isLoading}
                  aria-describedby={feedback ? "login-feedback" : undefined}
                  className={`${INPUT_BASE} pl-11 pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? tr(locale, "Sembunyikan password", "Hide password")
                      : tr(locale, "Tampilkan password", "Show password")
                  }
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-xl text-[#8494a3] transition hover:text-[#263A50] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#263A50]/25 dark:text-zinc-500 dark:hover:text-zinc-200 dark:focus-visible:ring-[#D6B978]/40"
                >
                  {showPassword ? <EyeOffIcon className="h-[17px] w-[17px]" /> : <EyeIcon className="h-[17px] w-[17px]" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[12.5px] font-medium">
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[#5a6c7d] dark:text-zinc-400">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={isLoading}
                  className="peer sr-only"
                />
                <span className="flex h-4 w-4 items-center justify-center rounded-[5px] border border-[#263A50]/25 bg-white text-transparent transition peer-checked:border-[#263A50] peer-checked:bg-[#263A50] peer-checked:text-[#F4F0E8] peer-focus-visible:ring-2 peer-focus-visible:ring-[#263A50]/30 dark:border-white/20 dark:bg-white/[0.06] dark:peer-checked:border-[#D6B978] dark:peer-checked:bg-[#D6B978] dark:peer-checked:text-[#1E2E40]">
                  <CheckIcon className="h-3 w-3" />
                </span>
                {tr(locale, "Ingat saya di perangkat ini", "Remember me on this device")}
              </label>
            </div>

            {feedback && (
              <div
                id="login-feedback"
                role={feedback.type === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed ${
                  feedback.type === "error" ? "login-shake" : ""
                } ${
                  feedback.type === "error"
                    ? "border-red-200 bg-red-50/90 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    : "border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    feedback.type === "error"
                      ? "bg-red-100 text-red-600 dark:bg-red-900/60 dark:text-red-300"
                      : "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-300"
                  }`}
                >
                  {feedback.type === "error" ? <AlertIcon className="h-3 w-3" /> : <CheckIcon className="h-3 w-3" />}
                </span>
                <span>{feedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              aria-busy={isLoading}
              className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#263A50] px-4 text-[14px] font-semibold tracking-tight text-white transition duration-200 hover:bg-[#1E2E40] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D6B978]/45 disabled:cursor-wait disabled:opacity-85 dark:bg-[#D6B978] dark:text-[#1B2B3C] dark:hover:bg-[#E2C98F] dark:focus-visible:ring-[#D6B978]/35"
            >
              {isLoading ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80"
                  />
                  {feedback?.type === "success"
                    ? tr(locale, "Mengalihkan...", "Redirecting...")
                    : tr(locale, "Memeriksa akun...", "Checking account...")}
                </>
              ) : (
                <>
                  {tr(locale, "Masuk ke dashboard", "Sign in to dashboard")}
                  <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <footer
          className="login-rise flex flex-col items-center justify-between gap-1.5 border-t border-[#263A50]/10 pt-4 text-[11px] text-[#6f8192] sm:flex-row dark:border-white/10 dark:text-zinc-500"
          style={{ animationDelay: "240ms" }}
        >
          <p>
            © 2026 chiessewby •{" "}
            <span className="font-semibold text-[#263A50] dark:text-zinc-300">KriyaTrack</span>
          </p>
          <p className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D6B978]" />
            {tr(locale, "Sistem internal", "Internal system")}
          </p>
        </footer>
      </div>
    </section>
  );
}
