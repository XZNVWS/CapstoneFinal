"use client";

import { statusLabel, useLocale } from "@/shared/lib/i18n";
import { statusIndex } from "@/features/orders/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/shared/types";
import { CheckIcon } from "@/shared/components/icons";

export function StatusStepper({ status }: { status: OrderStatus }) {
  const locale = useLocale();
  const current = statusIndex(status);

  return (
    <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {ORDER_STATUSES.map((step, index) => {
        const isDone = index < current;
        const isCurrent = index === current;

        return (
          <li key={step} className="relative flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${
                  isDone
                    ? "bg-forest dark:bg-[#3d566b] text-white ring-forest"
                    : isCurrent
                      ? "bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100 ring-forest"
                      : "bg-white dark:bg-[#18212b] text-zinc-400 dark:text-zinc-500 ring-zinc-200"
                }`}
              >
                {isDone ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
              </span>
              {index < ORDER_STATUSES.length - 1 && (
                <span
                  className={`hidden h-px flex-1 sm:block ${
                    index < current ? "bg-forest/40" : "bg-zinc-200"
                  }`}
                />
              )}
            </div>
            <span
              className={`text-[10px] font-medium leading-tight sm:text-[11px] ${
                isCurrent
                  ? "text-forest dark:text-zinc-100"
                  : isDone
                    ? "text-zinc-600 dark:text-zinc-400"
                    : "text-zinc-400 dark:text-zinc-500"
              }`}
            >
              {statusLabel(step, locale)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
