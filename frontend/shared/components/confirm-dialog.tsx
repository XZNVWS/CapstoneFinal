"use client";

import { useEffect } from "react";
import { CheckIcon, CloseIcon, TrashIcon } from "@/shared/components/icons";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-[#263A50]/12 bg-white p-5 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.5)] dark:border-white/10 dark:bg-[#131c26]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              destructive
                ? "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400"
                : "bg-cream text-forest dark:bg-[#243241] dark:text-terracotta"
            }`}
          >
            {destructive ? (
              <TrashIcon className="h-4.5 w-4.5" />
            ) : (
              <CheckIcon className="h-4.5 w-4.5" />
            )}
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 transition hover:bg-cream/60 hover:text-forest dark:hover:bg-white/10 dark:hover:text-white"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <h2 className="mt-3 text-sm font-bold tracking-tight text-forest dark:text-zinc-100">
          {title}
        </h2>
        <p className="mt-2 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[#263A50]/15 px-4 text-[11px] font-semibold text-zinc-600 transition hover:bg-cream/60 dark:border-white/15 dark:text-zinc-300 dark:hover:bg-white/10"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex h-9 items-center justify-center rounded-full px-4 text-[11px] font-semibold transition ${
              destructive
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-forest text-white hover:bg-forest-700 dark:bg-terracotta dark:text-[#131c26] dark:hover:bg-terracotta/90"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
