"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  activeProductOptions,
  itemFieldId,
  type OrderItemField,
} from "@/features/orders/lib/order-items";
import { SESSION_LABEL } from "@/features/orders/lib/orders";
import {
  PUBLIC_FIELD_IDS,
  PUBLIC_FORM_INITIAL,
  toPublicPayload,
  validatePublicOrder,
} from "@/features/public-form/lib/public-order";
import type {
  OrderBatch,
  PublicOrderFormErrors,
  PublicOrderFormField,
  PublicOrderFormValues,
  SubmissionCreateResponse,
} from "@/shared/types";
import { ArrowLeftIcon, CheckIcon, SparklesIcon, WalletIcon } from "@/shared/components/icons";
import {
  FieldError,
  inputClass,
  Label,
  OrderItemCard,
  SectionTitle,
} from "@/features/orders/components/order-fields";
import { PublicFormFooter } from "@/features/public-form/components/public-form-footer";

type SubmittedItem = {
  reference: string;
  product: string;
  size: string;
  color: string;
  quantity: number;
};

type SubmissionResult = {
  customerName: string;
  items: SubmittedItem[];
};

function focusError(key: string): void {
  let id: string | undefined;
  if (key.startsWith("items.")) {
    const [, index, field] = key.split(".");
    id = itemFieldId("public-item", Number(index), field as OrderItemField);
  } else {
    id = PUBLIC_FIELD_IDS[key as PublicOrderFormField];
  }
  if (id) document.getElementById(id)?.focus();
}

function SuccessCard({
  result,
  onReset,
}: {
  result: SubmissionResult;
  onReset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-[0_10px_40px_rgba(16,24,20,0.06)]">
        <div className="bg-emerald-50 px-6 py-8 text-center sm:px-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
            <CheckIcon className="h-7 w-7" />
          </span>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
            {result.items.length} pengajuan terkirim
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#7A3E63] sm:text-3xl">
            Terima kasih, {result.customerName}!
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600">
            Pesananmu sudah masuk. Kami akan menghubungi lewat kontak yang kamu isi
            untuk konfirmasi.
          </p>
        </div>

        <div className="px-6 py-6 sm:px-10">
          <div className="flex items-center justify-between rounded-xl bg-[#FBEFF2] px-4 py-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
              Total item
            </span>
            <span className="font-mono text-sm font-bold text-[#7A3E63]">
              {result.items.length} item
            </span>
          </div>

          <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
            {result.items.map((item, index) => (
              <li key={item.reference} className="flex flex-col gap-1 px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xs font-semibold text-zinc-800">
                    {index + 1}. {item.product}
                  </span>
                  <span className="text-[10px] font-semibold text-[#7A3E63]">
                    {item.quantity} pcs
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-500">
                    {item.size} · {item.color}
                  </span>
                  <span className="font-mono text-[9px] text-zinc-400">
                    {item.reference}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-5 rounded-xl bg-sky-50 px-3 py-2.5 text-[11px] leading-relaxed text-sky-800 ring-1 ring-inset ring-sky-100">
            Pemilik akan mengonfirmasi detail, total, ongkir, dan instruksi pembayaran lewat chat.
          </p>

          <button
            type="button"
            onClick={onReset}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#C46F9E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B25F8D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C46F9E]/40 focus-visible:ring-offset-2"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Isi pesanan lain
          </button>
        </div>
      </div>
    </div>
  );
}

export function PublicOrderForm({
  formSwitcher,
  activeBatch,
}: {
  formSwitcher?: ReactNode;
  activeBatch?: OrderBatch | null;
}) {
  const [form, setForm] = useState<PublicOrderFormValues>(PUBLIC_FORM_INITIAL);
  const [errors, setErrors] = useState<PublicOrderFormErrors>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  const options = useMemo(() => activeProductOptions(activeBatch ?? null), [activeBatch]);

  function update(field: PublicOrderFormField, value: string): void {
    setForm((previous) => ({ ...previous, [field]: value }));
    setServerMessage(null);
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
    setServerMessage(null);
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



  function resetForm(): void {
    setForm(PUBLIC_FORM_INITIAL);
    setErrors({});
    setServerMessage(null);
    setResult(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const nextErrors = validatePublicOrder(form, options);
    setErrors(nextErrors);
    setServerMessage(null);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      focusError(firstInvalid);
      return;
    }

    setSubmitting(true);
    const submitted: SubmittedItem[] = [];
    try {
      for (const [index, item] of form.items.entries()) {
        const payload = toPublicPayload(form, item, options, activeBatch?.slug);
        try {
          const response = await fetch("/api/submissions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = (await response.json()) as SubmissionCreateResponse;
          if (!data.ok) {
            const mapped: PublicOrderFormErrors = {};
            for (const [field, message] of Object.entries(data.errors ?? {})) {
              const itemField = ["product", "size", "color", "quantity"].find((name) => name === field);
              mapped[itemField ? `items.${index}.${itemField}` : field] = message;
            }
            setErrors(mapped);
            setServerMessage(
              `Item ${index + 1} gagal: ${data.message}${
                submitted.length > 0 ? ` ${submitted.length} item sebelumnya sudah terkirim.` : ""
              }`,
            );
            if (Object.keys(mapped).length > 0) focusError(Object.keys(mapped)[0]);
            return;
          }
          if (!response.ok) {
            setServerMessage("Pengajuan gagal dikirim. Coba lagi sebentar.");
            return;
          }
          submitted.push({
            reference: data.reference,
            product: payload.product,
            size: payload.size,
            color: payload.color,
            quantity: payload.quantity,
          });
        } catch {
          setServerMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
          return;
        }
      }

      setResult({ customerName: form.customerName.trim(), items: submitted });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="force-light min-h-screen bg-[#FFF7F8] text-zinc-900">
      <header className="bg-[#C46F9E] text-white">
        <div className="mx-auto flex max-w-5xl items-center px-4 py-3.5 sm:px-6">
          <Link href="/form" className="flex items-center gap-2.5">
            <Image src="/chiessewby-logo.jpg" alt="chiessewby" width={40} height={28} className="h-8 w-auto rounded-md bg-white/90 object-contain ring-1 ring-black/10 dark:ring-white/20" />
            <span>
              <span className="block text-sm font-bold tracking-tight">chiessewby</span>
              <span className="block text-[9px] font-semibold uppercase tracking-[0.2em] text-white/60">Form Pre-Order</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {formSwitcher && <div className="mb-6">{formSwitcher}</div>}
        {result ? (
          <SuccessCard result={result} onReset={resetForm} />
        ) : (
          <>
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#F6D77A]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C89A12] ring-1 ring-inset ring-[#F2C14E]/30">
                <SparklesIcon className="h-3 w-3" />
                {SESSION_LABEL}
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#7A3E63] sm:text-4xl">Formulir Pesanan Custom</h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">
                Isi data diri dan detail pesananmu. Kami akan menghubungi lewat kontak yang kamu isi untuk konfirmasi.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {["4 field per item", "Tanpa upload bukti"].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-200">
                    <CheckIcon className="h-3 w-3 text-emerald-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
              <div className="space-y-4">
                <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <SectionTitle step="01" title="Data pelanggan" />
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label htmlFor={PUBLIC_FIELD_IDS.customerName}>Nama lengkap</Label>
                      <input id={PUBLIC_FIELD_IDS.customerName} type="text" value={form.customerName} onChange={(event) => update("customerName", event.target.value)} placeholder="Contoh: Sinta Maharani" autoComplete="name" aria-invalid={Boolean(errors.customerName)} aria-describedby={errors.customerName ? "public-customer-name-error" : undefined} className={inputClass(errors.customerName)} />
                      <FieldError id="public-customer-name-error" message={errors.customerName} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor={PUBLIC_FIELD_IDS.contact}>Nomor WhatsApp</Label>
                      <input id={PUBLIC_FIELD_IDS.contact} type="text" value={form.contact} onChange={(event) => update("contact", event.target.value)} placeholder="0812-3456-7890" autoComplete="tel" aria-invalid={Boolean(errors.contact)} aria-describedby={errors.contact ? "public-contact-error" : undefined} className={inputClass(errors.contact)} />
                      <FieldError id="public-contact-error" message={errors.contact} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor={PUBLIC_FIELD_IDS.notes} optional>Catatan (termasuk alamat pengiriman)</Label>
                      <textarea id={PUBLIC_FIELD_IDS.notes} value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Alamat lengkap, permintaan khusus, atau tenggat" rows={2} className="min-h-[40px] w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-[#C46F9E]/40 focus:outline-none focus:ring-2 focus:ring-[#C46F9E]/10" />
                      <FieldError id="public-notes-error" message={errors.notes} />
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <SectionTitle step="02" title="Item pesanan" />
                  <p className="-mt-2 mb-3 text-[10px] leading-relaxed text-zinc-400">Isi detail produk yang kamu pesan.</p>
                  <div className="space-y-3">
                    {form.items.map((item, index) => (
                      <OrderItemCard key={index} prefix="public-item" index={index} item={item} options={options} errors={errors} onChange={(field, value) => updateItem(index, field, value)} onRemove={() => undefined} canRemove={false} showHeader={false} />
                    ))}
                  </div>
                </section>
              </div>

              <aside className="lg:sticky lg:top-6">
                <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDECEF] text-[#7A3E63]"><WalletIcon className="h-4 w-4" /></span>
                    <h2 className="text-sm font-semibold text-[#7A3E63]">Ringkasan pesanan</h2>
                  </div>
                  <div className="mt-4 space-y-2 text-xs">
                    {form.items.map((item, index) => (
                      <div key={index} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-zinc-800">{item.product || "Nama produk"}</p>
                          <p className="text-[10px] text-zinc-400">{item.size || "Size"} · {item.color || "Warna"}</p>
                        </div>
                        <span className="shrink-0 font-semibold text-zinc-900">{item.quantity || 0} pcs</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 rounded-lg bg-[#FBEFF2] px-2.5 py-2 text-[10px] leading-relaxed text-zinc-500">Total harga, DP, ongkir, dan instruksi pembayaran akan dikonfirmasi pemilik lewat chat.</p>
                  {serverMessage && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-medium text-red-700">{serverMessage}</p>}
                  {Object.keys(errors).length > 0 && !serverMessage && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-medium text-red-700">Periksa kembali kolom bertanda merah sebelum mengirim.</p>}
                  <button type="submit" disabled={submitting} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#C46F9E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B25F8D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C46F9E]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                    {submitting ? "Mengirim…" : (<><CheckIcon className="h-4 w-4" />Kirim Pesanan</>)}
                  </button>
                  <p className="mt-2.5 text-center text-[10px] leading-relaxed text-zinc-400">Dengan mengirim form, kamu setuju dihubungi untuk konfirmasi pesanan.</p>
                </div>
              </aside>
            </form>
          </>
        )}
      </main>

      <PublicFormFooter />
    </div>
  );
}
