"use client";

import { formatCurrency, formatNumber } from "@/shared/lib/format";
import { tr, useLocale } from "@/shared/lib/i18n";
import type { TrendMode } from "@/features/ai/lib/ai";

type TrendChartProps = {
  labels: string[];
  values: number[];
  mode: TrendMode;
};

const WIDTH = 640;
const HEIGHT = 240;
const PADDING = { top: 16, right: 12, bottom: 28, left: 56 };

function formatValue(value: number, mode: TrendMode): string {
  return mode === "revenue" ? formatCurrency(value) : formatNumber(value);
}

export function TrendChart({ labels, values, mode }: TrendChartProps) {
  const locale = useLocale();
  if (values.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-zinc-200 text-[11px] text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
        {tr(locale, "Belum ada data untuk grafik tren.", "No data for the trend chart yet.")}
      </div>
    );
  }

  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const maxValue = Math.max(...values, 0);
  const safeMax = maxValue > 0 ? maxValue : 1;

  const points = values.map((value, index) => ({
    x:
      PADDING.left +
      (values.length > 1
        ? (index * innerWidth) / (values.length - 1)
        : innerWidth / 2),
    y:
      PADDING.top +
      innerHeight -
      (Math.min(value, safeMax) / safeMax) * innerHeight,
  }));

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");

  const labelEvery = Math.max(1, Math.ceil(values.length / 6));

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="w-full"
      role="img"
      aria-label={tr(locale, "Grafik tren penjualan", "Sales trend chart")}
    >
      {[0, 0.5, 1].map((fraction) => {
        const y =
          PADDING.top + innerHeight - fraction * innerHeight;
        return (
          <g key={fraction}>
            <line
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={y}
              y2={y}
              className="stroke-zinc-200 dark:stroke-zinc-700"
              strokeWidth={1}
            />
            <text
              x={PADDING.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-zinc-400 dark:fill-zinc-500"
              fontSize={9}
            >
              {formatValue(Math.round(safeMax * fraction), mode)}
            </text>
          </g>
        );
      })}

      {linePath && (
        <path
          d={linePath}
          fill="none"
          className="stroke-forest dark:stroke-[#8aa9c4]"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {points.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={3.5}
          className="fill-[#F4F0E8] stroke-forest dark:fill-[#18212b] dark:stroke-[#8aa9c4]"
          strokeWidth={2}
        />
      ))}

      {labels.map((label, index) =>
        index % labelEvery === 0 || index === labels.length - 1 ? (
          <text
            key={index}
            x={points[index]?.x ?? PADDING.left}
            y={HEIGHT - PADDING.bottom + 16}
            textAnchor="middle"
            className="fill-zinc-400 dark:fill-zinc-500"
            fontSize={9}
          >
            {label}
          </text>
        ) : null,
      )}
    </svg>
  );
}
