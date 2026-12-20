"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "@/shared/components/icons";
import { tr, useLocale } from "@/shared/lib/i18n";

export type PaginationProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
};

const ITEM_LABEL_EN: Record<string, string> = {
  pesanan: "orders",
  "pesanan aktif": "active orders",
  "pesanan selesai": "completed orders",
  "pesanan dihapus": "deleted orders",
};

function buildPageWindow(page: number, pageCount: number): number[] {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }

  const start = Math.max(0, Math.min(page - 2, pageCount - 5));
  return Array.from({ length: 5 }, (_, index) => start + index);
}

export function Pagination({
  page,
  pageCount,
  pageSize,
  total,
  onPageChange,
  itemLabel = "pesanan",
}: PaginationProps) {
  const locale = useLocale();
  if (total === 0) return null;

  const start = page * pageSize + 1;
  const end = Math.min(total, (page + 1) * pageSize);
  const pages = buildPageWindow(page, Math.max(pageCount, 1));
  const resolvedItemLabel = tr(locale, itemLabel, ITEM_LABEL_EN[itemLabel] ?? itemLabel);

  return (
    <div className="flex flex-col gap-2.5 border-t border-zinc-100 dark:border-zinc-800 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
        {tr(locale, "Menampilkan", "Showing")}{" "}
        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
          {start}–{end}
        </span>{" "}
        {tr(locale, "dari", "of")}{" "}
        <span className="font-semibold text-zinc-700 dark:text-zinc-300">{total}</span>{" "}
        {resolvedItemLabel}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 0}
          aria-label={tr(locale, "Halaman sebelumnya", "Previous page")}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>

        {pages.map((item) => {
          const active = item === page;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[11px] font-semibold transition ${
                active
                  ? "bg-forest dark:bg-[#3d566b] text-white shadow-sm"
                  : "border border-transparent text-zinc-500 dark:text-zinc-400 hover:border-zinc-200 hover:text-forest dark:hover:text-white"
              }`}
            >
              {item + 1}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount - 1}
          aria-label={tr(locale, "Halaman berikutnya", "Next page")}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
