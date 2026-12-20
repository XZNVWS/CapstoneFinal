"use client";

import { statusLabel, useLocale } from "@/shared/lib/i18n";
import { STATUS_DOTS, STATUS_STYLES } from "@/features/orders/lib/status";
import type { OrderStatus } from "@/shared/types";

export function StatusPill({ status }: { status: OrderStatus }) {
  const locale = useLocale();

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status]}`} />
      {statusLabel(status, locale)}
    </span>
  );
}
