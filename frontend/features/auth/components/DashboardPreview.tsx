import Image from "next/image";
import {
  PREVIEW_METRICS,
  PREVIEW_ORDERS,
  PREVIEW_SIDEBAR_ITEMS,
} from "@/features/auth/lib/constants";
import {
  ChartIcon,
  ClipboardListIcon,
  HomeIcon,
  SettingsIcon,
  SparklesIcon,
} from "@/shared/components/icons";

const PREVIEW_ICONS: Record<string, typeof HomeIcon> = {
  Dashboard: HomeIcon,
  "Pesanan PO": ClipboardListIcon,
  "Form & Batch": SparklesIcon,
  Prediksi: ChartIcon,
  Pengaturan: SettingsIcon,
};

const PRODUCTION_STAGES = ["DP", "Produksi", "Pelunasan", "Kirim"] as const;

export function DashboardPreview() {
  return (
    <section
      aria-hidden="true"
      className="pointer-events-none relative hidden min-h-dvh select-none flex-col justify-center overflow-hidden bg-[#1E2E40] px-10 py-14 lg:flex xl:px-14 xl:py-16"
    >
      {/* Garis pemisah halus antara panel login dan ruang kerja */}
      <div className="absolute inset-y-0 left-0 w-px bg-white/10" />

      <div className="relative mx-auto w-full max-w-[640px]">
        {/* Keterangan singkat, bukan dekorasi */}
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D6B978]">
              Ruang kerja KriyaTrack
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-white/60">
              Gambaran dashboard: pesanan, pembayaran, dan progres produksi chiessewby.
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-medium text-white/35">chiessewby</span>
        </div>

        {/* Tampilan aplikasi: sidebar + ruang kerja */}
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_40px_90px_-44px_rgba(0,0,0,0.75)]">
          <div className="grid grid-cols-12">
            {/* Sidebar */}
            <div className="col-span-4 flex flex-col bg-[#263A50] p-4 text-white">
              <div>
                <div className="flex items-center gap-2">
                  <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-lg bg-[#F4F0E8] ring-1 ring-white/20">
                    <Image
                      src="/kriyatrack-k-logo-nobg.png"
                      alt=""
                      fill
                      sizes="28px"
                      className="object-contain p-0.5"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold tracking-tight">KriyaTrack</span>
                    <span className="block text-[7px] font-semibold uppercase tracking-[0.18em] text-white/40">
                      Manajemen PO
                    </span>
                  </div>
                </div>

                <p className="mt-5 px-1.5 text-[7.5px] font-bold uppercase tracking-[0.2em] text-white/30">
                  Menu utama
                </p>
                <div className="mt-2 space-y-1 text-[10px]">
                  {PREVIEW_SIDEBAR_ITEMS.map((item) => {
                    const Icon = PREVIEW_ICONS[item] ?? ClipboardListIcon;
                    const active = item === "Pesanan PO";
                    return (
                      <div
                        key={item}
                        className={`relative flex items-center gap-2 rounded-lg px-2 py-1.5 ${
                          active
                            ? "bg-white/12 font-semibold text-white ring-1 ring-white/10"
                            : "text-white/55"
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-3 w-[2px] -translate-y-1/2 rounded-full bg-[#D6B978]" />
                        )}
                        <Icon
                          className={`h-3 w-3 shrink-0 ${
                            active ? "text-[#F0DCAE]" : "text-white/40"
                          }`}
                        />
                        {item}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-auto space-y-3 pt-5">
                <div className="flex items-center justify-between gap-2 px-1 text-[9px] text-white/55">
                  <span>Batch aktif</span>
                  <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[8px] font-semibold text-[#F0DCAE]">
                    2 batch
                  </span>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.06] p-2">
                  <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[#F4F0E8] ring-1 ring-white/20">
                    <Image
                      src="/kriyatrack-k-logo-nobg.png"
                      alt=""
                      fill
                      sizes="28px"
                      className="object-contain p-0.5"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold text-white">Tim chiessewby</p>
                    <p className="truncate text-[8px] text-white/55">Admin produksi</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Ruang kerja */}
            <div className="col-span-8 bg-[#F7F3EC] p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold text-[#1F3044]">
                    Pesanan PO <span className="font-normal text-[#7a8b9b]">· chiessewby</span>
                  </p>
                  <p className="mt-0.5 text-[9px] text-[#7a8b9b]">
                    Rekap pesanan custom &amp; progres pembayaran
                  </p>
                </div>
                <span className="rounded-lg bg-[#263A50] px-2.5 py-1.5 text-[9px] font-semibold text-white">
                  + Tambah PO
                </span>
              </div>

              {/* Pencarian & filter */}
              <div className="mt-3 flex items-center gap-2">
                <div className="flex h-7 flex-1 items-center gap-1.5 rounded-lg border border-[#263A50]/10 bg-white px-2.5 text-[9px] text-[#9aa8b5]">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <span>Cari pelanggan / produk...</span>
                </div>
                <div className="flex h-7 items-center gap-1 rounded-lg border border-[#263A50]/10 bg-white px-2.5 text-[9px] text-[#526B78]">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3 6h18M7 12h10M10 18h4" />
                  </svg>
                  <span>Filter</span>
                </div>
              </div>

              {/* Ringkasan angka */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {PREVIEW_METRICS.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-[#263A50]/10 bg-white px-2.5 py-2"
                  >
                    <p className="text-[8px] font-medium text-[#7a8b9b]">{metric.label}</p>
                    <p
                      className={`mt-0.5 text-[11px] font-bold ${
                        "highlight" in metric && metric.highlight
                          ? "text-[#263A50]"
                          : "text-[#1F3044]"
                      }`}
                    >
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Daftar pesanan + tahap produksi */}
              <div className="mt-3 space-y-2">
                {PREVIEW_ORDERS.map((order) => (
                  <div
                    key={order.code}
                    className="rounded-xl border border-[#263A50]/10 bg-white px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold text-[#1F3044]">
                          <span className="mr-1.5 font-mono text-[9px] font-normal text-[#9aa8b5]">
                            {order.code}
                          </span>
                          {order.name}
                        </p>
                        <p className="mt-0.5 truncate text-[9px] text-[#7a8b9b]">{order.spec}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[8px] font-semibold ring-1 ${order.statusStyle}`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-4 gap-1">
                      {PRODUCTION_STAGES.map((stage, index) => {
                        const reached = index < order.stage;
                        const current = index === order.stage - 1;
                        return (
                          <div key={stage}>
                            <div
                              className={`h-1 rounded-full ${
                                current
                                  ? "bg-[#263A50]"
                                  : reached
                                    ? "bg-[#4E6B5A]"
                                    : "bg-[#263A50]/10"
                              }`}
                            />
                            <p
                              className={`mt-1 truncate text-[7.5px] font-medium ${
                                current
                                  ? "text-[#263A50]"
                                  : reached
                                    ? "text-[#4E6B5A]"
                                    : "text-[#9aa8b5]"
                              }`}
                            >
                              {stage}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#263A50]/10">
                        <div
                          className={`h-full rounded-full ${
                            order.paidPct === 100 ? "bg-[#4E6B5A]" : "bg-[#D6B978]"
                          }`}
                          style={{ width: `${order.paidPct}%` }}
                        />
                      </div>
                      <span className="text-[8px] font-semibold text-[#7a8b9b]">
                        {order.paidLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
