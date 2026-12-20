"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  formatCurrency,
  formatDateTime,
  formatGroupedDigits,
  initials,
  stripNonDigits,
} from "@/shared/lib/format";
import { statusLabel, tr, useLocale } from "@/shared/lib/i18n";
import {
  isFullyPaid,
  nextStatus,
  orderTotal,
  remainingBalance,
} from "@/features/orders/lib/orders";
import { STATUS_NOTES } from "@/features/orders/lib/status";
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  PrinterIcon,
  TrashIcon,
  WalletIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { StatusPill } from "@/features/orders/components/status-pill";
import { StatusStepper } from "@/features/orders/components/status-stepper";
import { OrderEditModal } from "@/features/orders/components/order-edit-modal";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 20h4l10.5-10.5a2.12 2.12 0 00-3-3L5 17v3zM13.5 6.5l3 3"
      />
    </svg>
  );
}

const STATUS_NOTES_EN: Record<keyof typeof STATUS_NOTES, string> = {
  DP: "DP received, order added to the waiting list.",
  Produksi: "Order production has started.",
  Pelunasan: "Production is complete, awaiting final payment.",
  "Siap Kirim": "Payment complete, order is ready to ship.",
  Selesai: "Order received by the customer and archived to history.",
};

type ActionMessage = { type: "success" | "error"; text: string };

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-dashed border-zinc-100 dark:border-zinc-800 py-2.5 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">{label}</dt>
      <dd className="text-xs font-medium text-zinc-800 dark:text-zinc-200 sm:max-w-[70%] sm:text-right">
        {value}
      </dd>
    </div>
  );
}

export function OrderDetailView({ orderId }: { orderId: string }) {
  const locale = useLocale();
  const { orders, advanceStatus, markPaid, recordDp, deleteOrder } = useOrders();
  const router = useRouter();
  const [message, setMessage] = useState<ActionMessage | null>(null);
  // null = ikut nilai tersimpan; string = hasil ketikan pengguna.
  const [dpInput, setDpInput] = useState<string | null>(null);
  const [proofOpen, setProofOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<
    "dp" | "paid" | "advance" | null
  >(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    destructive?: boolean;
    action: () => void;
  } | null>(null);

  const order = orders.find((item) => item.id === orderId);
  const dpValue = dpInput ?? (order && order.dp > 0 ? String(order.dp) : "");

  useEffect(() => {
    if (!proofOpen) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setProofOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [proofOpen]);

  if (!order) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-sm font-semibold text-forest dark:text-zinc-100">
          {tr(locale, "Pesanan tidak ditemukan", "Order not found")}
        </p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {tr(
            locale,
            "Data pesanan mungkin sudah dihapus atau tautan tidak valid.",
            "The order may have been deleted or the link is invalid.",
          )}
        </p>
        <Link
          href="/pelacakan"
          className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-xs font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
        >
          {tr(locale, "Kembali ke Pelacakan Status", "Back to Order Tracking")}
        </Link>
      </div>
    );
  }

  const total = orderTotal(order);
  const remaining = remainingBalance(order);
  const paid = Math.min(order.dp, total);
  const paidPct = total > 0 ? Math.min(Math.round((paid / total) * 100), 100) : 0;
  const next = nextStatus(order.status);
  const blocked = next === "Siap Kirim" && remaining > 0;
  const completed = order.status === "Selesai";
  const backHref = completed ? "/riwayat" : "/pelacakan";
  const backLabel = completed
    ? tr(locale, "Kembali ke Riwayat Pesanan", "Back to Order History")
    : tr(locale, "Kembali ke Pelacakan Status", "Back to Order Tracking");
  const history = [...order.history].reverse();
  const needsDpVerification =
    !completed && order.dp === 0 && Boolean(order.proofImage);

  async function handleAdvance() {
    if (!order || actionBusy) return;
    setActionBusy("advance");
    setMessage(null);
    const result = await advanceStatus(order.id);
    setActionBusy(null);
    setMessage(
      result.ok
        ? {
            type: "success",
            text: tr(
              locale,
              `Status berhasil diperbarui ke ${statusLabel(result.status, locale)}.`,
              `Status updated to ${statusLabel(result.status, locale)}.`,
            ),
          }
        : { type: "error", text: result.message },
    );
  }

  async function handleRecordDp() {
    if (!order || actionBusy) return;

    const parsed = Number(dpValue);
    if (!dpValue.trim() || !Number.isFinite(parsed)) {
      setMessage({
        type: "error",
        text: tr(locale, "Isi nominal DP terlebih dahulu.", "Enter the DP amount first."),
      });
      return;
    }

    setActionBusy("dp");
    setMessage(null);
    const result = await recordDp(order.id, Math.round(parsed));
    setActionBusy(null);
    setMessage(
      result.ok
        ? {
            type: "success",
            text: tr(
              locale,
              `Nominal DP ${formatCurrency(result.dp)} tercatat di pembayaran dan riwayat.`,
              `DP amount ${formatCurrency(result.dp)} recorded in payments and history.`,
            ),
          }
        : { type: "error", text: result.message },
    );
    if (result.ok) setDpInput(null);
  }

  async function handleDelete() {
    if (!order || deleting) return;
    const isCompleted = order.status === "Selesai";
    setConfirmDialog({
      title: tr(locale, "Hapus pesanan ini?", "Delete this order?"),
      message: tr(locale, "Tindakan ini tidak bisa dibatalkan.", "This action cannot be undone."),
      confirmLabel: tr(locale, "Hapus", "Delete"),
      destructive: true,
      action: () => {
        void (async () => {
          setDeleting(true);
          setDeleteError(null);
          const result = await deleteOrder(order.id, { force: isCompleted });
          if (!result.ok) {
            setDeleting(false);
            setDeleteError(
              result.message ??
                tr(locale, "Pesanan gagal dihapus.", "Failed to delete order."),
            );
            return;
          }
          router.push("/pesanan");
          router.refresh();
        })();
      },
    });
  }

  async function handleMarkPaid() {
    if (!order || actionBusy) return;
    setConfirmDialog({
      title: tr(
        locale,
        `Catat pelunasan sebesar ${formatCurrency(remaining)}?`,
        `Record final payment of ${formatCurrency(remaining)}?`,
      ),
      message: tr(
        locale,
        "Tindakan ini akan menandai pembayaran lunas dan membuka status Siap Kirim.",
        "This will mark the order as fully paid and unlock the Ready to Ship status.",
      ),
      confirmLabel: tr(locale, "Catat Pelunasan", "Record Payment"),
      destructive: false,
      action: () => {
        void (async () => {
          setActionBusy("paid");
          setMessage(null);
          const result = await markPaid(order.id);
          setActionBusy(null);
          setMessage(
            result.ok
              ? {
                  type: "success",
                  text: tr(
                    locale,
                    "Pelunasan dicatat. Sisa pembayaran kini Rp 0 dan status Siap Kirim terbuka.",
                    "Final payment recorded. The remaining balance is now Rp 0 and the Ready to Ship status is unlocked.",
                  ),
                }
              : { type: "error", text: result.message },
          );
        })();
      },
    });
  }

  return (
    <div>
      <ConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title ?? ""}
        message={confirmDialog?.message ?? ""}
        confirmLabel={confirmDialog?.confirmLabel}
        destructive={confirmDialog?.destructive ?? true}
        onConfirm={() => {
          if (confirmDialog) confirmDialog.action();
          setConfirmDialog(null);
        }}
        onCancel={() => setConfirmDialog(null)}
      />
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 transition hover:text-forest dark:hover:text-white print:hidden"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {backLabel}
      </Link>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream dark:bg-[#243241] text-sm font-bold text-forest dark:text-zinc-100">
            {initials(order.customerName)}
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              {order.code} • {order.session}
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-2xl">
              {order.customerName}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {order.product}
              {order.variant ? ` • ${order.variant}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:pt-1">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white print:hidden"
          >
            <PrinterIcon className="h-3.5 w-3.5" />
            {tr(locale, "Cetak nota", "Print receipt")}
          </button>
          {!completed && (
            <button
              type="button"
              onClick={() => {
                setEditNotice(null);
                setDeleteError(null);
                setEditOpen(true);
              }}
              className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-forest transition hover:border-forest/30 hover:bg-cream/60 dark:border-zinc-700 dark:bg-[#18212b] dark:text-zinc-100 dark:hover:border-zinc-500 dark:hover:bg-[#243241]"
            >
              <PencilIcon className="h-3.5 w-3.5" />
              {tr(locale, "Edit", "Edit")}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={deleting}
            aria-busy={deleting}
            className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-red-600 dark:text-red-400 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            {deleting
              ? tr(locale, "Menghapus...", "Deleting...")
              : tr(locale, "Hapus", "Delete")}
          </button>
          <StatusPill status={order.status} />
          {needsDpVerification && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200 ring-1 ring-inset ring-amber-200">
              <AlertIcon className="h-3 w-3" />
              {tr(locale, "Perlu verifikasi DP", "DP verification needed")}
            </span>
          )}
        </div>
      </div>

      {editNotice && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
        >
          <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{editNotice}</p>
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[11px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{deleteError}</p>
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Alur status pesanan", "Order status flow")}
            </h2>
            <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Status hanya dapat maju satu langkah dan setiap perubahan tercatat.",
                "Status can only advance one step at a time and every change is recorded.",
              )}
            </p>
            <div className="mt-4">
              <StatusStepper status={order.status} />
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
                {tr(locale, "Rincian pesanan", "Order details")}
              </h2>
              <div className="text-right text-[10px] text-zinc-400 dark:text-zinc-500">
                <p>
                  {tr(
                    locale,
                    `Dibuat ${formatDateTime(order.createdAt, locale)} WIB`,
                    `Created ${formatDateTime(order.createdAt, locale)} WIB`,
                  )}
                </p>
                <p>
                  {tr(
                    locale,
                    `Diperbarui ${formatDateTime(order.updatedAt, locale)} WIB`,
                    `Updated ${formatDateTime(order.updatedAt, locale)} WIB`,
                  )}
                </p>
              </div>
            </div>
            <dl className="mt-2">
              <InfoRow label={tr(locale, "Kontak", "Contact")} value={order.contact} />
              <InfoRow label={tr(locale, "Produk", "Product")} value={order.product} />
              <InfoRow
                label={tr(locale, "Spesifikasi custom", "Custom specification")}
                value={order.variant || "—"}
              />
              {order.batch && (
                <>
                  <InfoRow label="Batch PO" value={order.batch.title} />
                  {order.batch.answers.map((answer) => (
                    <InfoRow
                      key={answer.fieldId}
                      label={answer.label}
                      value={answer.value || "—"}
                    />
                  ))}
                </>
              )}
              <InfoRow
                label={tr(locale, "Kuantitas", "Quantity")}
                value={`${order.quantity} pcs × ${formatCurrency(order.unitPrice)}`}
              />
              <InfoRow
                label={tr(locale, "Alamat pengiriman", "Shipping address")}
                value={order.shippingAddress}
              />
              <InfoRow label={tr(locale, "Catatan", "Notes")} value={order.notes || "—"} />
            </dl>
          </section>

          {order.proofImage && (
            <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
                  {tr(locale, "Bukti pembayaran", "Payment proof")}
                </h2>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Dilampirkan lewat form publik", "Attached via public form")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProofOpen(true)}
                aria-label={tr(
                  locale,
                  `Perbesar bukti pembayaran ${order.code}`,
                  `Enlarge payment proof ${order.code}`,
                )}
                className="mt-3 block w-full cursor-zoom-in overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#141c24] transition hover:border-forest/30 dark:hover:border-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
              >
                <Image
                  src={order.proofImage}
                  alt={tr(
                    locale,
                    `Bukti pembayaran ${order.code}`,
                    `Payment proof ${order.code}`,
                  )}
                  width={960}
                  height={640}
                  unoptimized
                  className="max-h-80 w-full object-contain"
                />
              </button>
              <p className="mt-2 text-[10px] text-zinc-400 dark:text-zinc-500">
                {tr(
                  locale,
                  "Klik gambar untuk melihat ukuran penuh.",
                  "Click the image to view it at full size.",
                )}
              </p>
            </section>
          )}

          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Riwayat pesanan", "Order history")}
            </h2>
            <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Perubahan status dan pencatatan pembayaran, terbaru di atas.",
                "Status changes and payment records, newest first.",
              )}
            </p>

            <ol className="relative mt-4 space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-zinc-200">
              {history.map((entry, index) => (
                <li key={`${entry.status}-${entry.at}-${index}`} className="relative flex gap-3">
                  <span
                    className={`relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-1 ${
                      index === 0
                        ? "bg-forest dark:bg-[#3d566b] text-white ring-forest"
                        : "bg-white dark:bg-[#18212b] text-zinc-400 dark:text-zinc-500 ring-zinc-200"
                    }`}
                  >
                    {index === 0 ? (
                      <CheckIcon className="h-3.5 w-3.5" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
                    )}
                  </span>
                  <div className="min-w-0 pb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {statusLabel(entry.status, locale)}
                      </p>
                      {index === 0 && (
                        <span className="rounded-full bg-cream dark:bg-[#243241] px-1.5 py-0.5 text-[9px] font-semibold text-forest dark:text-zinc-100">
                          {tr(locale, "Terbaru", "Latest")}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                      {formatDateTime(entry.at, locale)} WIB
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {entry.note ??
                        tr(
                          locale,
                          STATUS_NOTES[entry.status],
                          STATUS_NOTES_EN[entry.status],
                        )}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
                <WalletIcon className="h-4 w-4" />
              </span>
              <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
                {tr(locale, "Ringkasan pembayaran", "Payment summary")}
              </h2>
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500 dark:text-zinc-400">
                  {tr(locale, "Total harga", "Total price")}
                </dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatCurrency(total)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500 dark:text-zinc-400">
                  {tr(locale, "DP / terbayar", "DP / paid")}
                </dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatCurrency(paid)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-zinc-200 dark:border-zinc-800 pt-2">
                <dt className="font-medium text-zinc-600 dark:text-zinc-400">
                  {tr(locale, "Sisa pelunasan", "Remaining balance")}
                </dt>
                <dd
                  className={`text-base font-bold ${
                    remaining === 0 ? "text-emerald-700 dark:text-emerald-300" : "text-terracotta"
                  }`}
                >
                  {formatCurrency(remaining)}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className={`h-full rounded-full ${
                    isFullyPaid(order) ? "bg-emerald-500" : "bg-terracotta"
                  }`}
                  style={{ width: `${paidPct}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
                {paidPct}%
              </span>
            </div>

            {needsDpVerification && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-2 text-[10px] leading-relaxed text-amber-900 dark:text-amber-200">
                <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <p>
                  {tr(
                    locale,
                    "Bukti transfer sudah dilampirkan, tetapi belum ada nominal DP yang dicatat. Cocokkan bukti lalu isi nominal di bawah.",
                    "A transfer proof has been attached, but no DP amount has been recorded yet. Verify the proof and enter the amount below.",
                  )}
                </p>
              </div>
            )}

            {!completed && (
              <div className="mt-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dp-amount"
                    className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400"
                  >
                    {tr(locale, "DP / terbayar (Rp)", "DP / paid (Rp)")}
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={total <= 0}
                      onClick={() => setDpInput(String(Math.round(total / 2)))}
                      className="rounded-md bg-white dark:bg-[#18212b] px-1.5 py-0.5 text-[9px] font-semibold text-zinc-600 dark:text-zinc-400 ring-1 ring-inset ring-zinc-200 transition hover:bg-zinc-50 dark:hover:bg-[#1d2833] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      disabled={total <= 0}
                      onClick={() => setDpInput(String(total))}
                      className="rounded-md bg-white dark:bg-[#18212b] px-1.5 py-0.5 text-[9px] font-semibold text-zinc-600 dark:text-zinc-400 ring-1 ring-inset ring-zinc-200 transition hover:bg-zinc-50 dark:hover:bg-[#1d2833] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {tr(locale, "Lunas", "Paid")}
                    </button>
                  </div>
                </div>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="dp-amount"
                    type="text"
                    inputMode="numeric"
                    value={formatGroupedDigits(dpValue)}
                    onChange={(event) => setDpInput(stripNonDigits(event.target.value))}
                    placeholder={formatGroupedDigits(String(Math.round(total / 2)))}
                    className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRecordDp()}
                    disabled={actionBusy !== null || total <= 0}
                    aria-busy={actionBusy === "dp"}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3 text-[11px] font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 disabled:cursor-wait disabled:opacity-60"
                  >
                    {actionBusy === "dp"
                      ? tr(locale, "Menyimpan...", "Saving...")
                      : tr(locale, "Simpan", "Save")}
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    "Isi sesuai bukti transfer yang sudah diverifikasi. Perubahan nominal tercatat di riwayat pesanan.",
                    "Enter the amount per the verified transfer proof. Amount changes are recorded in the order history.",
                  )}
                </p>
              </div>
            )}

            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => void handleMarkPaid()}
                disabled={actionBusy !== null}
                aria-busy={actionBusy === "paid"}
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-forest/20 bg-cream/60 px-3 text-xs font-semibold text-forest dark:text-zinc-100 transition hover:border-forest/40 hover:bg-cream dark:hover:bg-[#243241] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 disabled:cursor-wait disabled:opacity-60"
              >
                <WalletIcon className="h-4 w-4" />
                {actionBusy === "paid"
                  ? tr(locale, "Menyimpan pelunasan...", "Saving payment...")
                  : tr(
                      locale,
                      `Catat Pelunasan ${formatCurrency(remaining)}`,
                      `Record Payment ${formatCurrency(remaining)}`,
                    )}
              </button>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckIcon className="h-4 w-4 shrink-0" />
                {tr(locale, "Lunas — sisa pembayaran Rp 0", "Paid off — Rp 0 remaining")}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <h2 className="text-xs font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Perbarui status", "Update status")}
            </h2>

            {next && (
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  {statusLabel(order.status, locale)}
                </span>
                <ChevronRightIcon className="h-3 w-3" />
                <span className="font-semibold text-forest dark:text-zinc-100">
                  {statusLabel(next, locale)}
                </span>
              </div>
            )}

            {blocked && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-2 text-[10px] leading-relaxed text-amber-900 dark:text-amber-200">
                <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <p>
                  {tr(
                    locale,
                    `Sisa pembayaran ${formatCurrency(remaining)}. Tombol `,
                    `Remaining balance ${formatCurrency(remaining)}. The `,
                  )}
                  <strong>{statusLabel("Siap Kirim", locale)}</strong>
                  {tr(
                    locale,
                    " aktif setelah pelunasan dicatat.",
                    " button becomes available once payment is recorded.",
                  )}
                </p>
              </div>
            )}

            {next ? (
              <button
                type="button"
                onClick={() => void handleAdvance()}
                disabled={blocked || actionBusy !== null}
                aria-busy={actionBusy === "advance"}
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-forest dark:bg-[#3d566b] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-700 dark:hover:bg-[#4a6580] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:disabled:bg-zinc-700"
              >
                {actionBusy === "advance"
                  ? tr(locale, "Memperbarui status...", "Updating status...")
                  : tr(
                      locale,
                      `Lanjutkan ke ${statusLabel(next, locale)}`,
                      `Continue to ${statusLabel(next, locale)}`,
                    )}
              </button>
            ) : (
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckIcon className="h-4 w-4 shrink-0" />
                  {completed
                    ? tr(
                        locale,
                        "Pesanan sudah selesai dan masuk riwayat.",
                        "Order is completed and in history.",
                      )
                    : tr(
                        locale,
                        "Pesanan sudah berada di status akhir.",
                        "Order is already at its final status.",
                      )}
                </div>
                {completed && (
                  <Link
                    href="/riwayat"
                    className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 transition hover:bg-zinc-50 dark:hover:bg-[#1d2833]"
                  >
                    {tr(locale, "Lihat di Riwayat Pesanan", "View in Order History")}
                  </Link>
                )}
              </div>
            )}

            <p className="mt-2.5 text-[10px] leading-relaxed text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Perubahan status otomatis tersimpan pada riwayat beserta waktu kejadian.",
                "Status changes are automatically saved to history along with their timestamp.",
              )}
            </p>

            {message && (
              <p
                role={message.type === "error" ? "alert" : "status"}
                className={`mt-3 rounded-lg border px-2.5 py-2 text-[10px] font-medium ${
                  message.type === "error"
                    ? "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300"
                    : "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300"
                }`}
              >
                {message.text}
              </p>
            )}
          </section>
        </aside>
      </div>

      {editOpen && (
        <OrderEditModal
          order={order}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            setEditNotice(
              tr(
                locale,
                "Detail pesanan berhasil diperbarui.",
                "Order details updated successfully.",
              ),
            );
          }}
        />
      )}

      {proofOpen && order.proofImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr(
            locale,
            `Bukti pembayaran ${order.code}`,
            `Payment proof ${order.code}`,
          )}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <button
            type="button"
            aria-label={tr(locale, "Tutup bukti pembayaran", "Close payment proof")}
            onClick={() => setProofOpen(false)}
            className="absolute inset-0 cursor-zoom-out"
          />
          <div className="relative w-full max-w-3xl">
            <button
              type="button"
              onClick={() => setProofOpen(false)}
              aria-label={tr(locale, "Tutup bukti pembayaran", "Close payment proof")}
              className="absolute -top-10 right-0 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 sm:-right-10 sm:top-0"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
            <Image
              src={order.proofImage}
              alt={tr(
                locale,
                `Bukti pembayaran ${order.code}`,
                `Payment proof ${order.code}`,
              )}
              width={1600}
              height={1200}
              unoptimized
              className="max-h-[85vh] w-full rounded-xl bg-white dark:bg-[#18212b] object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
