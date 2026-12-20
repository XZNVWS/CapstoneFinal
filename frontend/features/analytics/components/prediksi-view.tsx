"use client";

import { KriyaTrackEmbed } from "@/features/analytics/components/kriyatrack-embed";
import { tr, useLocale } from "@/shared/lib/i18n";

export function PrediksiView() {
  const locale = useLocale();

  return (
    <div className="min-h-full">
      <div className="mx-auto w-full max-w-[1600px] space-y-4">
        <div className="flex flex-col gap-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-forest-olive dark:text-[#9db3c4]">
            {tr(locale, "KriyaTrack • Analitik", "KriyaTrack • Analytics")}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-forest dark:text-zinc-100">
            {tr(locale, "Prediksi & Analitik", "Forecast & Analytics")}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Dashboard analitik UMKM Chiessewby (Streamlit) — tema otomatis mengikuti mode terang/gelap.",
              "Chiessewby SME analytics dashboard (Streamlit) — theme follows light/dark mode automatically.",
            )}
          </p>
        </div>
        <KriyaTrackEmbed />
      </div>
    </div>
  );
}
