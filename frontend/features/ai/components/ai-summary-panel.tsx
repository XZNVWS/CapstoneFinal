"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { ChatIcon, RefreshIcon, SparklesIcon } from "@/shared/components/icons";
import {
  computeAiSummary,
  readCachedSummary,
  summaryCacheKey,
  writeCachedSummary,
  type AiSummary,
  type DashboardRangeKey,
} from "@/features/ai/lib/ai";
import { openAssistant } from "@/features/ai/lib/ai-assistant";
import { formatDateTime } from "@/shared/lib/format";
import { tr, useLocale } from "@/shared/lib/i18n";
import type { Order } from "@/shared/types";

type AiSummaryPanelProps = {
  orders: Order[];
  rangeKey: DashboardRangeKey;
};

const emptySubscribe = () => () => {};

/** Bernilai false saat SSR/hidrasi, true setelah klien aktif. */
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function AiSummaryPanel({ orders, rangeKey }: AiSummaryPanelProps) {
  const locale = useLocale();
  const isClient = useIsClient();
  const cacheKey = summaryCacheKey(rangeKey, orders);
  const [override, setOverride] = useState<{
    key: string;
    summary: AiSummary;
  } | null>(null);

  // Cache lokal dipakai lebih dulu agar berpindah menu tidak menghitung ulang.
  const summary = useMemo(() => {
    if (override && override.key === cacheKey) return override.summary;
    if (!isClient) return null;
    return readCachedSummary(cacheKey) ?? computeAiSummary(orders);
  }, [override, cacheKey, isClient, orders]);

  useEffect(() => {
    if (summary) writeCachedSummary(cacheKey, summary);
  }, [cacheKey, summary]);

  function refresh() {
    const next = computeAiSummary(orders);
    writeCachedSummary(cacheKey, next);
    setOverride({ key: cacheKey, summary: next });
  }

  return (
    <section className="rounded-2xl border border-forest-olive/25 bg-forest-olive/10 p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] dark:border-[#2b3f52] dark:bg-[#16222d] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-olive text-white dark:bg-[#3d566b]">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Ringkasan Analitik AI", "AI Analytics Summary")}
            </h2>
            <p className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
              {tr(
                locale,
                "Dihitung otomatis dari data dashboard aktif — tanpa perlu menulis pertanyaan.",
                "Calculated automatically from active dashboard data — no need to type a question.",
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            aria-label={tr(locale, "Refresh analisis", "Refresh analysis")}
            title={tr(locale, "Refresh analisis", "Refresh analysis")}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-forest-olive/25 bg-white px-2.5 text-[10px] font-semibold text-forest-olive transition hover:bg-white/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-olive/40 dark:border-zinc-700 dark:bg-[#18212b] dark:text-[#a8c0d4] dark:hover:bg-[#1d2833]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openAssistant}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-forest-olive px-3 text-[10px] font-semibold text-white transition hover:bg-forest-olive/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-olive/40"
          >
            <ChatIcon className="h-3.5 w-3.5" />
            {tr(locale, "Perdalam di chat", "Dive deeper in chat")}
          </button>
        </div>
      </div>

      {summary ? (
        <>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {summary.items.map((item) => (
              <li
                key={item.point}
                className="rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-[#18212b]"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-forest-olive dark:text-[#9db3c4]">
                  {item.point}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[10px] text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              `Terakhir diperbarui ${formatDateTime(summary.generatedAt, locale)} WIB • Cache lokal aktif: tidak memanggil API berulang saat berpindah menu.`,
              `Last updated ${formatDateTime(summary.generatedAt, locale)} WIB • Local cache active: no repeated API calls when switching pages.`,
            )}
          </p>
        </>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-[#18212b]"
            />
          ))}
        </div>
      )}
    </section>
  );
}
