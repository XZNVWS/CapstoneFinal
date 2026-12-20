"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChatIcon,
  CloseIcon,
  ExpandIcon,
  MinimizeIcon,
  RefreshIcon,
  SendIcon,
} from "@/shared/components/icons";
import {
  closeAssistant,
  toggleAssistant,
  useAssistantOpen,
} from "@/features/ai/lib/ai-assistant";
import {
  pageLabel,
  quickQuestionsFor,
} from "@/features/ai/lib/ai-chat";
import { useOrders } from "@/features/orders/components/orders-provider";
import { useAiChat } from "@/features/ai/hooks/use-ai-chat";
import { MessageBubble, TypingBubble } from "@/features/ai/components/ai-messages";
import { tr, useLocale, type Locale } from "@/shared/lib/i18n";

const QUESTION_EN: Record<string, string> = {
  "Ringkas omzet dan sisa tagihan": "Summarize revenue and outstanding balances",
  "Produk apa yang prioritas produksi?": "Which products are production priorities?",
  "Siapa pelanggan dengan tagihan tertunggak?": "Which customers have overdue bills?",
  "Bagaimana tren penjualan saat ini?": "How are sales trending right now?",
  "Tagihan mana yang paling tertunggak?": "Which bills are the most overdue?",
  "Berapa total sisa tagihan belum lunas?": "What is the total outstanding balance?",
  "Pesanan mana yang perlu segera ditindaklanjuti?": "Which orders need immediate follow-up?",
  "Status pesanan apa yang paling banyak?": "Which order status is the most common?",
  "Data apa saja yang wajib diisi?": "Which fields are required?",
  "Bagaimana cara mencatat DP?": "How do I record a down payment?",
  "Produk apa yang paling sering dipesan?": "Which products are ordered most often?",
  "Ringkas data pesanan saat ini": "Summarize the current order data",
  "Berapa kuota pesanan yang sudah masuk dari form?": "How many order slots have been filled from the form?",
  "Periode batch apa yang paling baru?": "Which batch period is the most recent?",
  "Bagaimana cara membagikan form publik?": "How do I share the public form?",
  "Berapa pesanan berasal dari form custom?": "How many orders came from the custom form?",
  "Bagaimana cara mengisi form pemesanan?": "How do I fill out the order form?",
  "Produk apa yang tersedia di katalog?": "Which products are available in the catalog?",
  "Bagaimana cara mengirim bukti pembayaran?": "How do I submit proof of payment?",
  "Ringkas pesanan dari form publik": "Summarize orders from the public form",
  "Pesanan mana yang paling lama menunggu pelunasan?": "Which order has been waiting longest for final payment?",
  "Status mana yang perlu diperbarui?": "Which statuses need to be updated?",
  "Pesanan mana yang siap dikirim?": "Which orders are ready to ship?",
  "Ringkas progres produksi": "Summarize production progress",
  "Berapa omzet dari pesanan selesai?": "What is the revenue from completed orders?",
  "Produk apa yang paling banyak terjual?": "Which products sold the most?",
  "Siapa pelanggan yang paling sering selesai?": "Which customer has the most completed orders?",
  "Ringkas riwayat pesanan": "Summarize order history",
  "Apa saja yang perlu perhatian?": "What needs attention?",
  "Jelaskan peringatan kritis": "Explain the critical alerts",
  "Bagaimana cara menghilangkan alert?": "How do I clear alerts?",
  "Siapa pemilik akun KriyaTrack?": "Who owns the KriyaTrack account?",
  "Pengaturan apa saja yang tersedia?": "What settings are available?",
  "Bagaimana cara mengubah bahasa?": "How do I change the language?",
  "Ringkas data pesanan saya": "Summarize my order data",
  "Ringkasan data saya": "Summary of my data",
  "Apa yang perlu diperhatikan?": "What should I keep an eye on?",
  "Apa status pesanan ini?": "What is the status of this order?",
  "Berapa sisa tagihan pesanan ini?": "What is the remaining balance on this order?",
  "Apa langkah status berikutnya?": "What is the next status step?",
  "Ringkas pesanan ini untuk produksi": "Summarize this order for production",
};

const PAGE_LABEL_EN: Record<string, string> = {
  "Halaman Dashboard": "Dashboard Page",
  "Halaman Pesanan PO": "PO Orders Page",
  "Halaman Input Pesanan": "Order Entry Page",
  "Halaman Form & Batch": "Forms & Batches Page",
  "Halaman Form Publik": "Public Form Page",
  "Halaman Progres & Pelunasan": "Progress & Payment Page",
  "Halaman Riwayat Selesai": "Completed History Page",
  "Halaman Notifikasi": "Notifications Page",
  "Halaman Pengaturan": "Settings Page",
  "Halaman Detail Pesanan": "Order Detail Page",
  "Halaman Fitur": "Feature Page",
};

function localizeQuestion(question: string, locale: Locale): string {
  return locale === "en" ? (QUESTION_EN[question] ?? question) : question;
}

function localizePageLabel(label: string, locale: Locale): string {
  return locale === "en" ? (PAGE_LABEL_EN[label] ?? label) : label;
}

export function AiAssistant() {
  const locale = useLocale();
  const pathname = usePathname();
  const { orders } = useOrders();
  const open = useAssistantOpen();
  const [expanded, setExpanded] = useState(false);
  const { input, setInput, typing, messages, send, reset, model, aiConfigured } =
    useAiChat();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, typing]);

  const questions = quickQuestionsFor(pathname).map((question) =>
    localizeQuestion(question, locale),
  );
  const localizedPageLabel = localizePageLabel(pageLabel(pathname), locale);
  const statusText = tr(
    locale,
    `${localizedPageLabel} • data seluruh dashboard • ${orders.length} pesanan`,
    `${localizedPageLabel} • all dashboard data • ${orders.length} orders`,
  );
  const started = messages.length > 0;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={toggleAssistant}
          aria-label={tr(locale, "Buka Asisten Analitik AI", "Open AI Analytics Assistant")}
          className="fixed bottom-4 right-4 z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-forest-olive text-white shadow-lg transition hover:bg-forest-olive/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-olive/40"
        >
          <ChatIcon className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={tr(locale, "Asisten Analitik AI", "AI Analytics Assistant")}
          className={`fixed bottom-4 right-4 z-[80] flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl transition-all duration-300 ease-out dark:border-zinc-800 dark:bg-[#141c24] ${
            expanded
              ? "h-[min(82vh,calc(100vh-2rem))] w-[min(740px,calc(100vw-2rem))]"
              : "h-[min(540px,calc(100vh-2rem))] w-[min(400px,calc(100vw-2rem))]"
          }`}
        >
          <div className="flex items-start justify-between gap-2 bg-forest px-4 py-3 text-white dark:bg-[#16222d]">
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight">
                {tr(locale, "Asisten Analitik AI", "AI Analytics Assistant")}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-white/60">
                {statusText}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                aria-label={
                  expanded
                    ? tr(locale, "Kecilkan jendela", "Minimize window")
                    : tr(locale, "Perbesar jendela", "Maximize window")
                }
                title={
                  expanded
                    ? tr(locale, "Kecilkan", "Minimize")
                    : tr(locale, "Perbesar", "Maximize")
                }
                className="hidden h-8 w-8 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60 md:flex"
              >
                {expanded ? (
                  <MinimizeIcon className="h-4 w-4" />
                ) : (
                  <ExpandIcon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label={tr(locale, "Reset percakapan", "Reset conversation")}
                title={tr(locale, "Reset percakapan", "Reset conversation")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
              >
                <RefreshIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closeAssistant}
                aria-label={tr(locale, "Tutup", "Close")}
                title={tr(locale, "Tutup", "Close")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cream/60"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 border-b border-zinc-100 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-[#141c24]">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              {tr(locale, "Model AI", "AI Model")}
            </span>
            <span
              title={tr(
                locale,
                "Model ditentukan oleh konfigurasi server backend (OPENROUTER_MODEL).",
                "Model is determined by the backend server configuration (OPENROUTER_MODEL).",
              )}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[10px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-200"
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  aiConfigured === false
                    ? "bg-red-400"
                    : aiConfigured === true
                      ? "bg-emerald-500"
                      : "bg-zinc-300 dark:bg-zinc-600"
                }`}
              />
              <span className="truncate">
                {aiConfigured === false
                  ? tr(locale, "AI belum dikonfigurasi", "AI is not configured")
                  : model}
              </span>
            </span>
            <span className="ml-auto shrink-0 text-[9px] text-zinc-400 dark:text-zinc-500">
              {tr(locale, "diatur server", "set by server")}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3">
            {!started && (
              <>
                <div className="rounded-xl border border-forest-olive/20 bg-forest-olive/10 p-3 dark:border-[#2b3f52] dark:bg-[#16222d]">
                  <p className="text-[11px] font-semibold text-forest dark:text-zinc-100">
                    {tr(locale, "Pengantar", "Introduction")}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {tr(
                      locale,
                      "Saya dapat menjawab pertanyaan tentang data dashboard: ringkasan AI, prioritas produksi, tagihan jatuh tempo, metode pembayaran, dan tren penjualan. Pertanyaan cepat di bawah sudah disesuaikan dengan halaman yang sedang dibuka.",
                      "I can answer questions about dashboard data: AI summaries, production priorities, due invoices, payment methods, and sales trends. The quick questions below are tailored to the page you are currently viewing.",
                    )}
                  </p>
                </div>

                <div
                  className={
                    expanded
                      ? "mt-2 grid grid-cols-2 gap-2"
                      : "mt-2 space-y-1.5"
                  }
                >
                  {questions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => send(question)}
                      className="block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-[11px] font-medium text-zinc-600 transition hover:border-forest/30 hover:text-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/10 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:text-white"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div
              ref={bottomRef}
              className={started ? "space-y-2" : "mt-3 space-y-2"}
            >
              {messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  expanded={expanded}
                />
              ))}
              {typing && <TypingBubble />}
            </div>
          </div>

          <div className="border-t border-zinc-100 dark:border-zinc-800">
            {started && (
              <div
                className={`flex flex-wrap px-3 pt-2.5 ${
                  expanded ? "gap-2" : "gap-1.5"
                }`}
              >
                {questions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => send(question)}
                    className={`rounded-full border border-forest/20 bg-cream font-semibold text-forest transition hover:bg-cream/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20 dark:border-zinc-700 dark:bg-[#243241] dark:text-zinc-200 dark:hover:bg-[#2b3a4b] ${
                      expanded
                        ? "px-3 py-1.5 text-[11px]"
                        : "px-2.5 py-1 text-[10px]"
                    }`}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 p-3">
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    send(input);
                  }
                }}
                placeholder={tr(locale, "Tanya tentang data chiessewby...", "Ask about chiessewby data...")}
                className="h-9 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => send(input)}
                disabled={!input.trim() || typing}
                aria-label={tr(locale, "Kirim pesan", "Send message")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest text-white transition hover:bg-forest-700 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
              >
                <SendIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
