import {
  computeDueInvoices,
  getAiSummaryCached,
  totalOrderValue,
  type AiSummary,
} from "@/features/ai/lib/ai";
import { formatCurrency } from "@/shared/lib/format";
import { isCompletedOrder, remainingBalance } from "@/features/orders/lib/orders";
import { getOwnerProfile } from "@/features/auth/lib/owner";
import type { Order } from "@/shared/types";

export const CHAT_STORAGE_KEY = "kriyatrack.ai.chat.v1";

/** Model default backend (dipakai sebagai fallback sebelum health /api/v1/health menjawab). */
export const DEFAULT_AI_MODEL = "z-ai/glm-5.3:free";

export type AiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
};

export type AiChatContext = {
  orders: Order[];
  summary: AiSummary;
  activeCount: number;
  completedCount: number;
  outstanding: number;
};

const PAGE_LABELS: Record<string, string> = {
  "/dashboard": "Halaman Dashboard",
  "/pesanan": "Halaman Pesanan PO",
  "/pesanan/baru": "Halaman Input Pesanan",
  "/batch": "Halaman Form & Batch",
  "/form": "Halaman Form Publik",
  "/pelacakan": "Halaman Progres & Pelunasan",
  "/riwayat": "Halaman Riwayat Selesai",
  "/alert": "Halaman Notifikasi",
  "/pengaturan": "Halaman Pengaturan",
};

const QUICK_QUESTIONS: Record<string, string[]> = {
  "/dashboard": [
    "Ringkas omzet dan sisa tagihan",
    "Produk apa yang prioritas produksi?",
    "Siapa pelanggan dengan tagihan tertunggak?",
    "Bagaimana tren penjualan saat ini?",
  ],
  "/pesanan": [
    "Tagihan mana yang paling tertunggak?",
    "Berapa total sisa tagihan belum lunas?",
    "Pesanan mana yang perlu segera ditindaklanjuti?",
    "Status pesanan apa yang paling banyak?",
  ],
  "/pesanan/baru": [
    "Data apa saja yang wajib diisi?",
    "Bagaimana cara mencatat DP?",
    "Produk apa yang paling sering dipesan?",
    "Ringkas data pesanan saat ini",
  ],
  "/batch": [
    "Berapa kuota pesanan yang sudah masuk dari form?",
    "Periode batch apa yang paling baru?",
    "Bagaimana cara membagikan form publik?",
    "Berapa pesanan berasal dari form custom?",
  ],
  "/form": [
    "Bagaimana cara mengisi form pemesanan?",
    "Produk apa yang tersedia di katalog?",
    "Bagaimana cara mengirim bukti pembayaran?",
    "Ringkas pesanan dari form publik",
  ],
  "/pelacakan": [
    "Pesanan mana yang paling lama menunggu pelunasan?",
    "Status mana yang perlu diperbarui?",
    "Pesanan mana yang siap dikirim?",
    "Ringkas progres produksi",
  ],
  "/riwayat": [
    "Berapa omzet dari pesanan selesai?",
    "Produk apa yang paling banyak terjual?",
    "Siapa pelanggan yang paling sering selesai?",
    "Ringkas riwayat pesanan",
  ],
  "/alert": [
    "Apa saja yang perlu perhatian?",
    "Siapa pelanggan dengan tagihan tertunggak?",
    "Jelaskan peringatan kritis",
    "Bagaimana cara menghilangkan alert?",
  ],
  "/pengaturan": [
    "Siapa pemilik akun KriyaTrack?",
    "Pengaturan apa saja yang tersedia?",
    "Bagaimana cara mengubah bahasa?",
    "Ringkas data pesanan saya",
  ],
};

const DEFAULT_QUESTIONS = [
  "Ringkasan data saya",
  "Apa yang perlu diperhatikan?",
  "Produk apa yang prioritas produksi?",
  "Siapa pelanggan dengan tagihan tertunggak?",
];

const DETAIL_QUESTIONS = [
  "Apa status pesanan ini?",
  "Berapa sisa tagihan pesanan ini?",
  "Apa langkah status berikutnya?",
  "Ringkas pesanan ini untuk produksi",
];

export function quickQuestionsFor(pathname: string): string[] {
  if (QUICK_QUESTIONS[pathname]) return QUICK_QUESTIONS[pathname];
  if (pathname.startsWith("/pelacakan/")) return DETAIL_QUESTIONS;
  return DEFAULT_QUESTIONS;
}

export function pageLabel(pathname: string): string {
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  if (pathname.startsWith("/pelacakan/")) return "Halaman Detail Pesanan";
  return "Halaman Fitur";
}

function isAiMessage(value: unknown): value is AiMessage {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<AiMessage>;
  return (
    typeof candidate.id === "string" &&
    (candidate.role === "user" || candidate.role === "assistant") &&
    typeof candidate.text === "string"
  );
}

export function loadMessages(): AiMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isAiMessage);
  } catch {
    return [];
  }
}

export function newMessageId(suffix = ""): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${crypto.randomUUID()}${suffix}`;
  }
  return `msg-${Date.now()}${suffix}`;
}

export function buildChatContext(orders: Order[]): AiChatContext {
  return {
    orders,
    summary: getAiSummaryCached(orders),
    activeCount: orders.filter((order) => !isCompletedOrder(order)).length,
    completedCount: orders.filter((order) => isCompletedOrder(order)).length,
    outstanding: orders
      .filter((order) => !isCompletedOrder(order))
      .reduce((sum, order) => sum + Math.max(remainingBalance(order), 0), 0),
  };
}

/** Membuat balasan sederhana berbasis data yang tersedia (tanpa backend AI). */
export function generateReply(raw: string, ctx: AiChatContext): string {
  const q = raw.toLowerCase();
  const lines: string[] = [];

  if (/(tunggak|tagihan|sisa|belum lunas|jatuh tempo)/.test(q)) {
    if (ctx.outstanding <= 0) {
      return "Tidak ada tagihan jatuh tempo pada data saat ini.";
    }
    lines.push(
      `• ${formatCurrency(ctx.outstanding)} dari total sisa tagihan belum lunas.`,
    );
    const due = computeDueInvoices(ctx.orders, Date.now()).slice(0, 3);
    for (const item of due) {
      lines.push(
        `• ${item.order.customerName} — ${item.order.code}: sisa ${formatCurrency(item.remaining)} (menunggu ${item.days} hari).`,
      );
    }
    return lines.join("\n");
  }

  if (/(produksi|antrean|prioritas|kapan|siap kirim)/.test(q)) {
    const focus =
      ctx.summary.items[1]?.detail ?? "Belum ada pesanan menunggu produksi.";
    lines.push(`• ${focus}`);
    return lines.join("\n");
  }

  if (/(omzet|revenue|proyeksi|tren|penjualan|laris)/.test(q)) {
    lines.push(`• Omzet total: ${formatCurrency(totalOrderValue(ctx.orders))}`);
    lines.push(
      `• Pesanan: ${ctx.activeCount} aktif • ${ctx.completedCount} selesai`,
    );
    return lines.join("\n");
  }

  if (/(kuota|batch|form|custom|periode|tenggat)/.test(q)) {
    if (/(bagikan|share|link|url)/.test(q)) {
      return "Buka menu Form & Batch, lalu salin tautan form pada kartu batch yang ingin dibagikan. Tautan umum tersedia di /form.";
    }

    const customOrders = ctx.orders.filter((order) => order.batch !== undefined);
    const batches = new Map<
      string,
      { title: string; count: number; units: number; latest: string }
    >();
    for (const order of customOrders) {
      const info = order.batch;
      if (!info) continue;
      const current = batches.get(info.id) ?? {
        title: info.title || info.slug,
        count: 0,
        units: 0,
        latest: order.createdAt,
      };
      current.count += 1;
      current.units += order.quantity;
      if (order.createdAt > current.latest) current.latest = order.createdAt;
      batches.set(info.id, current);
    }

    const units = customOrders.reduce((sum, order) => sum + order.quantity, 0);
    lines.push(
      `• Kuota terisi: ${customOrders.length} pesanan custom (${units} pcs) dari ${batches.size} batch.`,
    );
    const newest = [...batches.values()].sort((a, b) =>
      a.latest < b.latest ? 1 : -1,
    )[0];
    if (newest) {
      lines.push(
        `• Periode terbaru: ${newest.title} — ${newest.count} pesanan, ${newest.units} pcs (aktivitas terakhir ${newest.latest.slice(0, 10)}).`,
      );
    } else {
      lines.push("• Belum ada pesanan dari form batch custom.");
    }
    lines.push(
      `• Pesanan reguler: ${ctx.orders.length - customOrders.length} pesanan.`,
    );
    if (/(periode|tenggat)/.test(q)) {
      lines.push(
        "• Periode buka/tutup dan tenggat diatur pada kartu batch di menu Form & Batch.",
      );
    }
    return lines.join("\n");
  }

  if (/(rentang|range|7 hari|30 hari|90 hari)/.test(q)) {
    lines.push("• Sesi aktif: semua pesanan");
    lines.push(
      "• 7 hari / 30 hari / 90 hari: hanya pesanan terbaru dalam rentang tersebut",
    );
    return lines.join("\n");
  }

  if (/(status|progres|hambat)/.test(q)) {
    lines.push(
      `• ${ctx.activeCount} pesanan masih aktif dan perlu dipantau progresnya.`,
    );
    lines.push(
      `• ${ctx.summary.items[1]?.detail ?? "Belum ada antrean produksi."}`,
    );
    return lines.join("\n");
  }

  if (/(ditindaklanjuti|perlu.*perhatian|prioritas hari ini)/.test(q)) {
    for (const item of computeDueInvoices(ctx.orders, Date.now()).slice(0, 2)) {
      lines.push(
        `• Tagihan: ${item.order.customerName} — sisa ${formatCurrency(item.remaining)} (${item.days} hari).`,
      );
    }
    lines.push(
      `• ${ctx.summary.items[1]?.detail ?? "Belum ada antrean produksi."}`,
    );
    return lines.join("\n");
  }

  if (/(profil|pemilik|akun|pengaturan|bahasa|keluar|logout)/.test(q)) {
    lines.push(
      `• Pemilik akun: ${getOwnerProfile().name} (${getOwnerProfile().email}) — ${getOwnerProfile().role} ${getOwnerProfile().business}.`,
    );
    lines.push(
      "• Menu Pengaturan memuat profil pemilik, manajemen akun, dan konfigurasi sistem.",
    );
    lines.push(
      "• Bahasa diubah lewat tombol ID/EN; keluar akun lewat tombol logout.",
    );
    return lines.join("\n");
  }

  if (/(halo|hai|selamat|hello|hey)/.test(q)) {
    return "Halo! Saya siap menjawab pertanyaan tentang data KriyaTrack.";
  }

  for (const item of ctx.summary.items) {
    lines.push(`• ${item.point}: ${item.detail}`);
  }
  return lines.join("\n");
}

