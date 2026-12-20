"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  activeProductOptions,
  createOrderItem,
  findProductOption,
  MAX_ORDER_ITEMS,
  orderItemVariant,
  validateOrderItem,
  type OrderItemField,
  type ProductOption,
} from "@/features/orders/lib/order-items";
import type {
  CreateOrderInput,
  OrderBatch,
  OrderFormErrors,
  OrderFormField,
  OrderFormValues,
} from "@/shared/types";
import { ArrowLeftIcon, CheckIcon, ExternalLinkIcon, WalletIcon } from "@/shared/components/icons";
import {
  AddItemButton,
  FieldError,
  focusField,
  inputClass,
  itemErrorFieldId,
  Label,
  OrderItemCard,
  SectionTitle,
} from "@/features/orders/components/order-fields";
import { OrdersHubTabs } from "@/features/orders/components/orders-hub-tabs";
import { useOrders } from "@/features/orders/components/orders-provider";
import { tr, useLocale, type Locale } from "@/shared/lib/i18n";

type BatchListResponse =
  | { ok: true; batches: OrderBatch[] }
  | { ok: false; message: string };

const INITIAL_FORM: OrderFormValues = {
  customerName: "",
  contact: "",
  notes: "",
  items: [createOrderItem()],
};

const FIELD_IDS: Record<OrderFormField, string> = {
  customerName: "customer-name",
  contact: "contact",
  notes: "notes",
};

function validate(
  values: OrderFormValues,
  options: ProductOption[],
  locale: Locale,
): OrderFormErrors {
  const errors: OrderFormErrors = {};

  const name = values.customerName.trim();
  if (name.length < 2) {
    errors.customerName = tr(
      locale,
      "Nama pelanggan minimal 2 karakter.",
      "Customer name must be at least 2 characters.",
    );
  }
  const contact = values.contact.trim();
  if (!contact) {
    errors.contact = tr(
      locale,
      "Kontak pelanggan wajib diisi.",
      "Customer contact is required.",
    );
  } else if (contact.length < 5) {
    errors.contact = tr(
      locale,
      "Kontak pelanggan minimal 5 karakter.",
      "Customer contact must be at least 5 characters.",
    );
  }
  if (values.notes.length > 500) {
    errors.notes = tr(
      locale,
      "Catatan maksimal 500 karakter.",
      "Notes must be at most 500 characters.",
    );
  }

  values.items.forEach((item, index) => {
    Object.assign(errors, validateOrderItem(item, options, "items", index));
  });

  return errors;
}

function focusError(key: string): void {
  focusField(
    itemErrorFieldId("admin-item", key) ?? FIELD_IDS[key as OrderFormField],
  );
}

export function CreateOrderForm() {
  const locale = useLocale();
  const { addOrder } = useOrders();
  const router = useRouter();
  const [form, setForm] = useState<OrderFormValues>(INITIAL_FORM);
  const [errors, setErrors] = useState<OrderFormErrors>({});
  const [batches, setBatches] = useState<OrderBatch[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeBatch = batches.find((batch) => batch.status === "open") ?? null;
  const options = useMemo(
    () => activeProductOptions(activeBatch),
    [activeBatch],
  );

  useEffect(() => {
    let active = true;

    fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | BatchListResponse
          | null;
        if (active && data?.ok) setBatches(data.batches);
      })
      .catch(() => {
        // Batch gagal dimuat: form tetap memakai katalog.
      });

    return () => {
      active = false;
    };
  }, []);

  function update(field: OrderFormField, value: string): void {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateItem(index: number, field: OrderItemField, value: string): void {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        return { ...item, [field]: value };
      }),
    }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[`items.${index}.${field}`];
      if (field === "product") {
        delete next[`items.${index}.size`];
        delete next[`items.${index}.color`];
      }
      return next;
    });
  }

  function addItem(): void {
    if (form.items.length >= MAX_ORDER_ITEMS) return;
    setForm((previous) => ({
      ...previous,
      items: [...previous.items, createOrderItem()],
    }));
    setErrors((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([key]) => !key.startsWith("items.")),
      ),
    );
  }

  function removeItem(index: number): void {
    if (form.items.length <= 1) return;
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
    setErrors((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([key]) => !key.startsWith("items.")),
      ),
    );
  }

  async function copyPublicLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/form`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validate(form, options, locale);
    setErrors(nextErrors);
    setSubmitError(null);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      focusError(firstInvalid);
      return;
    }

    const notes = form.notes.trim();
    const payloads: CreateOrderInput[] = form.items.map((item) => {
      const option = findProductOption(options, item.product);
      const quantity = Number(item.quantity);

      return {
        customerName: form.customerName.trim(),
        contact: form.contact.trim(),
        product: option?.name ?? item.product.trim(),
        size: item.size.trim(),
        color: item.color.trim(),
        variant: orderItemVariant(item),
        quantity,
        unitPrice:
          option?.price && option.price > 0
            ? option.price
            : Math.max(0, Math.round(Number(item.unitPrice || 0))),
        dp: 0,
        // Alamat sudah masuk ke catatan; kolom lama tetap diisi.
        shippingAddress: notes,
        notes: notes || undefined,
        batch: activeBatch
          ? {
              id: activeBatch.id,
              slug: activeBatch.slug,
              title: activeBatch.title,
              answers: [],
            }
          : undefined,
      };
    });

    setSubmitting(true);
    for (const [index, payload] of payloads.entries()) {
      const result = await addOrder(payload);
      if (!result.ok) {
        setSubmitting(false);
        setSubmitError(
          tr(
            locale,
            `Item ${index + 1} gagal disimpan ke server: ${result.message}${
              index > 0 ? ` (${index} item sebelumnya sudah tersimpan.)` : ""
            }`,
            `Item ${index + 1} failed to save to the server: ${result.message}${
              index > 0
                ? ` (${index} previous item${index > 1 ? "s" : ""} already saved.)`
                : ""
            }`,
          ),
        );
        return;
      }
    }
    router.push("/pesanan");
  }

  return (
    <div>
      <OrdersHubTabs />

      <Link
        href="/pesanan"
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 transition hover:text-forest dark:hover:text-white"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        {tr(locale, "Kembali ke Pesanan PO", "Back to PO Orders")}
      </Link>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "Menu Input Pesanan", "Order Input Menu")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Tambah Pesanan PO", "Add PO Order")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Isi identitas sekali, lalu tambahkan item. Setiap kartu memakai empat field yang sama dengan form publik dan menjadi satu PO terpisah.",
              "Fill in the customer details once, then add items. Each card uses the same four fields as the public form and becomes a separate PO.",
            )}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-dashed border-forest/25 bg-white/70 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
            <ExternalLinkIcon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-forest dark:text-zinc-100">
              {tr(locale, "Form publik untuk pelanggan", "Public form for customers")}
            </p>
            <p className="mt-0.5 max-w-lg text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {tr(locale, "Bagikan link", "Share the link")}{" "}
              <code className="rounded bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 font-mono text-[10px] text-forest dark:text-zinc-100">
                /form
              </code>
              {tr(
                locale,
                ". Struktur field-nya identik dengan form ini, including kartu item berulang.",
                ". Its field structure is identical to this form, including repeating item cards.",
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={copyPublicLink}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3 text-[11px] font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
          >
            {copied
              ? tr(locale, "Tersalin", "Copied")
              : tr(locale, "Salin link", "Copy link")}
          </button>
          <Link
            href="/form"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
          >
            {tr(locale, "Buka form", "Open form")}
            <ExternalLinkIcon className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
      >
        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <SectionTitle step="01" title={tr(locale, "Data pelanggan", "Customer details")} />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="customer-name">{tr(locale, "Nama pelanggan", "Customer name")}</Label>
                <input
                  id="customer-name"
                  type="text"
                  value={form.customerName}
                  onChange={(event) => update("customerName", event.target.value)}
                  placeholder={tr(locale, "Contoh: Sinta Maharani", "Example: Sinta Maharani")}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.customerName)}
                  aria-describedby={
                    errors.customerName ? "customer-name-error" : undefined
                  }
                  className={inputClass(errors.customerName)}
                />
                <FieldError
                  id="customer-name-error"
                  message={errors.customerName}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="contact">{tr(locale, "Nomor WhatsApp", "WhatsApp Number")}</Label>
                <input
                  id="contact"
                  type="text"
                  value={form.contact}
                  onChange={(event) => update("contact", event.target.value)}
                  placeholder={tr(locale, "0812-3456-7890 atau @username", "0812-3456-7890 or @username")}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.contact)}
                  aria-describedby={errors.contact ? "contact-error" : undefined}
                  className={inputClass(errors.contact)}
                />
                <FieldError id="contact-error" message={errors.contact} />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="notes" optional>
                  {tr(locale, "Catatan (termasuk alamat pengiriman)", "Notes (including shipping address)")}
                </Label>
                <textarea
                  id="notes"
                  value={form.notes}
                  onChange={(event) => update("notes", event.target.value)}
                  placeholder={tr(
                    locale,
                    "Alamat lengkap, permintaan khusus, atau tenggat",
                    "Full address, special requests, or deadline",
                  )}
                  rows={2}
                  className="min-h-[40px] w-full resize-y rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
                />
                <FieldError id="notes-error" message={errors.notes} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <SectionTitle step="02" title={tr(locale, "Item pesanan", "Order items")} />
            <p className="-mt-2 mb-3 text-[10px] leading-relaxed text-zinc-400 dark:text-zinc-500">
              {tr(
                locale,
                "Empat field per item. Opsi mengikuti batch aktif bila ada, jika tidak maka memakai katalog.",
                "Four fields per item. Options follow the active batch if available; otherwise the catalog is used.",
              )}
            </p>

            <div className="space-y-3">
              {form.items.map((item, index) => (
                <OrderItemCard
                  key={index}
                  prefix="admin-item"
                  index={index}
                  item={item}
                  options={options}
                  errors={errors}
                  onChange={(field, value) => updateItem(index, field, value)}
                  onRemove={() => removeItem(index)}
                  canRemove={form.items.length > 1}
                />
              ))}
            </div>

            <div className="mt-3">
              <AddItemButton
                onClick={addItem}
                disabled={form.items.length >= MAX_ORDER_ITEMS}
                label={tr(locale, "Tambah Item", "Add Item")}
              />
              {form.items.length >= MAX_ORDER_ITEMS && (
                <p className="mt-1.5 text-center text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    `Maksimal ${MAX_ORDER_ITEMS} item per pengajuan.`,
                    `Maximum of ${MAX_ORDER_ITEMS} items per submission.`,
                  )}
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-6">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
                <WalletIcon className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-semibold text-forest dark:text-zinc-100">
                {tr(locale, "Ringkasan pesanan", "Order summary")}
              </h2>
            </div>

            <div className="mt-4 space-y-2 text-xs">
              {form.items.map((item, index) => (
                <div
                  key={index}
                  className="flex items-start justify-between gap-3 border-b border-dashed border-zinc-100 dark:border-zinc-800 pb-2 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                      {item.product || `Item ${index + 1}`}
                    </p>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                      {item.size || "Size"} ·{" "}
                      {item.color || tr(locale, "Warna", "Color")} ·{" "}
                      {item.quantity || 0} pcs
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-zinc-900 dark:text-zinc-100">{item.quantity || 0} pcs</span>
                </div>
              ))}
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                {tr(
                  locale,
                  `${form.items.length} PO akan dibuat setelah disimpan.`,
                  `${form.items.length} PO${form.items.length === 1 ? "" : "s"} will be created after saving.`,
                )}
              </p>
            </div>

            <p className="mt-3 rounded-lg bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 px-2.5 py-2 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              {tr(locale, "Status awal setiap pesanan adalah", "The initial status of each order is")}{" "}
              <strong className="text-zinc-700 dark:text-zinc-300">DP</strong>{" "}
              {tr(
                locale,
                "dengan nominal Rp 0. Pemilik bisa mencatat DP lewat tabel Pesanan PO setelah disimpan.",
                "with a nominal amount of Rp 0. The owner can record the DP via the PO Orders table after saving.",
              )}
            </p>

            {Object.keys(errors).length > 0 && (
              <p className="mt-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-2.5 py-2 text-[10px] font-medium text-red-700 dark:text-red-300">
                {tr(
                  locale,
                  "Periksa kembali kolom bertanda merah sebelum menyimpan.",
                  "Please review the fields marked in red before saving.",
                )}
              </p>
            )}

            {submitError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-2.5 py-2 text-[10px] font-medium leading-relaxed text-red-700 dark:text-red-300"
              >
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-forest dark:bg-[#3d566b] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-700 dark:hover:bg-[#4a6580] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                tr(locale, "Menyimpan...", "Saving...")
              ) : (
                <>
                  <CheckIcon className="h-4 w-4" />
                  {tr(
                    locale,
                    `Simpan ${form.items.length} Pesanan`,
                    `Save ${form.items.length} Order${form.items.length === 1 ? "" : "s"}`,
                  )}
                </>
              )}
            </button>
            <Link
              href="/pesanan"
              className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 transition hover:bg-zinc-50 dark:hover:bg-[#1d2833]"
            >
              {tr(locale, "Batal", "Cancel")}
            </Link>
          </div>
        </aside>
      </form>
    </div>
  );
}

