"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import {
  itemFieldId,
  MAX_ITEM_QUANTITY,
  type OrderItemField,
  type ProductOption,
} from "@/features/orders/lib/order-items";
import type { OrderItemValue } from "@/shared/types";
import { PlusIcon, TrashIcon } from "@/shared/components/icons";
import { tr, useLocale } from "@/shared/lib/i18n";
import { formatGroupedDigits, stripNonDigits } from "@/shared/lib/format";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";

const STANDARD_SIZES = ["All Size", "XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;

export function Label({
  htmlFor,
  children,
  optional,
}: {
  htmlFor: string;
  children: ReactNode;
  optional?: boolean;
}) {
  const locale = useLocale();
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300"
    >
      {children}
      {optional ? (
        <span className="font-normal text-zinc-400 dark:text-zinc-500">
          {tr(locale, "(opsional)", "(optional)")}
        </span>
      ) : (
        <span className="text-terracotta">*</span>
      )}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

export function inputClass(error?: string): string {
  return `h-10 w-full rounded-xl border bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:outline-none focus:ring-2 dark:bg-[#18212b] dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
    error
      ? "border-red-300 focus:border-red-400 focus:ring-red-100 dark:border-red-900/60 dark:focus:border-red-700 dark:focus:ring-red-950/40"
      : "border-zinc-200 focus:border-forest/40 focus:ring-forest/10 dark:border-zinc-700 dark:focus:border-zinc-500"
  } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400 dark:disabled:bg-[#141c24] dark:disabled:text-zinc-500`;
}

/** Memetakan kunci error `items.<index>.<field>` ke ID input kartu item. */
export function itemErrorFieldId(prefix: string, key: string): string | undefined {
  if (!key.startsWith("items.")) return undefined;
  const [, index, field] = key.split(".");
  return itemFieldId(prefix, Number(index), field as OrderItemField);
}

export function focusField(id?: string): void {
  if (id) document.getElementById(id)?.focus();
}

export function SectionTitle({ step, title }: { step: string; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cream dark:bg-[#243241] font-mono text-[10px] font-bold text-forest dark:text-zinc-100">
        {step}
      </span>
      <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">{title}</h2>
    </div>
  );
}

/**
 * Kartu item standar: 4 field.
 * - Nama Produk: input teks bebas.
 * - Size: satu-satunya dropdown (ukuran standar / dari batch).
 * - Varian Warna: input teks bebas.
 * - Jumlah: input angka.
 */
export function OrderItemCard({
  prefix,
  index,
  item,
  options,
  errors,
  onChange,
  onRemove,
  canRemove,
  showHeader = true,
}: {
  prefix: string;
  index: number;
  item: OrderItemValue;
  options: ProductOption[];
  errors: Record<string, string>;
  onChange: (field: OrderItemField, value: string) => void;
  onRemove?: () => void;
  canRemove?: boolean;
  showHeader?: boolean;
}) {
  const locale = useLocale();
  const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null);
  const id = (field: OrderItemField) => itemFieldId(prefix, index, field);
  const error = (field: OrderItemField) => errors[`items.${index}.${field}`];

  const batchSizes = Array.from(new Set(options.flatMap((option) => option.sizes)));
  const sizes = batchSizes.length > 0 ? batchSizes : [...STANDARD_SIZES];

  return (
    <fieldset className="m-0 min-w-0 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#18212b] p-3.5 sm:p-4">
      <legend className="sr-only">
        {tr(locale, `Item pesanan ${index + 1}`, `Order item ${index + 1}`)}
      </legend>
      {showHeader && (
        <div className="flex items-center justify-between gap-2" aria-hidden="true">
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-forest dark:text-zinc-100">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cream dark:bg-[#243241] font-mono text-[9px]">
              {index + 1}
            </span>
            Item {String(index + 1).padStart(2, "0")}
          </span>
          <div className="flex items-center gap-2">
            {canRemove && onRemove && (
              <button
                type="button"
                onClick={() => setConfirmRemoveIndex(index)}
                aria-label={tr(locale, `Hapus item ${index + 1}`, `Remove item ${index + 1}`)}
                title={tr(locale, "Hapus item", "Remove item")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 dark:text-zinc-500 transition hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className={showHeader ? "mt-3 grid gap-3 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2"}>
        <div className="sm:col-span-2">
          <Label htmlFor={id("product")}>{tr(locale, "Nama Produk", "Product Name")}</Label>
          <input
            id={id("product")}
            type="text"
            value={item.product}
            onChange={(event) => onChange("product", event.target.value)}
            placeholder={tr(locale, "Contoh: Blouse Linen", "Example: Linen Blouse")}
            autoComplete="off"
            aria-invalid={Boolean(error("product"))}
            aria-describedby={error("product") ? `${id("product")}-error` : undefined}
            className={inputClass(error("product"))}
          />
          <FieldError id={`${id("product")}-error`} message={error("product")} />
        </div>

        <div>
          <Label htmlFor={id("size")}>Size</Label>
          <select
            id={id("size")}
            value={item.size}
            onChange={(event) => onChange("size", event.target.value)}
            aria-invalid={Boolean(error("size"))}
            aria-describedby={error("size") ? `${id("size")}-error` : undefined}
            className={inputClass(error("size"))}
          >
            <option value="">{tr(locale, "Pilih size…", "Select size…")}</option>
            {sizes.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
          <FieldError id={`${id("size")}-error`} message={error("size")} />
        </div>

        <div>
          <Label htmlFor={id("color")}>{tr(locale, "Varian Warna", "Color Variant")}</Label>
          <input
            id={id("color")}
            type="text"
            value={item.color}
            onChange={(event) => onChange("color", event.target.value)}
            placeholder={tr(locale, "Contoh: Sage, Butter, Hitam", "Example: Sage, Butter, Black")}
            aria-invalid={Boolean(error("color"))}
            aria-describedby={error("color") ? `${id("color")}-error` : undefined}
            className={inputClass(error("color"))}
          />
          <FieldError id={`${id("color")}-error`} message={error("color")} />
        </div>

        <div>
          <Label htmlFor={id("quantity")}>{tr(locale, "Jumlah", "Quantity")}</Label>
          <input
            id={id("quantity")}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_ITEM_QUANTITY}
            step={1}
            value={item.quantity}
            onChange={(event) => onChange("quantity", event.target.value)}
            aria-invalid={Boolean(error("quantity"))}
            aria-describedby={error("quantity") ? `${id("quantity")}-error` : undefined}
            className={inputClass(error("quantity"))}
          />
          <FieldError id={`${id("quantity")}-error`} message={error("quantity")} />
        </div>

        <div>
          <Label htmlFor={id("unitPrice")}>{tr(locale, "Harga Satuan (Rp)", "Unit Price (Rp)")}</Label>
          <input
            id={id("unitPrice")}
            type="text"
            inputMode="numeric"
            value={formatGroupedDigits(item.unitPrice)}
            onChange={(event) => onChange("unitPrice", stripNonDigits(event.target.value))}
            placeholder={tr(locale, "Contoh: 50.000", "Example: 50.000")}
            aria-invalid={Boolean(error("unitPrice"))}
            aria-describedby={error("unitPrice") ? `${id("unitPrice")}-error` : undefined}
            className={inputClass(error("unitPrice"))}
          />
          <FieldError id={`${id("unitPrice")}-error`} message={error("unitPrice")} />
        </div>
      </div>
      <ConfirmDialog
        open={confirmRemoveIndex !== null}
        title={tr(
          locale,
          `Hapus item ${(confirmRemoveIndex ?? 0) + 1}?`,
          `Delete item ${(confirmRemoveIndex ?? 0) + 1}?`,
        )}
        message={tr(locale, "Item ini akan dihapus dari formulir.", "This will remove the item from the form.")}
        confirmLabel={tr(locale, "Hapus", "Delete")}
        destructive
        onConfirm={() => {
          if (confirmRemoveIndex !== null) onRemove?.();
          setConfirmRemoveIndex(null);
        }}
        onCancel={() => setConfirmRemoveIndex(null)}
      />
    </fieldset>
  );
}

export function AddItemButton({
  onClick,
  disabled,
  label,
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  const locale = useLocale();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-forest/30 bg-white dark:bg-[#18212b] text-xs font-semibold text-forest dark:text-zinc-100 transition hover:border-forest/60 dark:hover:border-zinc-400 hover:bg-cream/40 dark:hover:bg-[#243241]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/20 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <PlusIcon className="h-4 w-4" />
      {label ?? tr(locale, "Tambah Item", "Add Item")}
    </button>
  );
}
