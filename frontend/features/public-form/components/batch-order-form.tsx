"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useMemo,
  useState,

  type FormEvent,
  type ReactNode,
} from "react";
import { validateBatchAnswers } from "@/features/batches/lib/batch";
import { formatShortDate } from "@/shared/lib/format";
import {
  batchProductOptions,
  createOrderItem,
  findProductOption,
  orderItemVariant,
  validateOrderItem,
  type OrderItemField,
} from "@/features/orders/lib/order-items";
import type {
  BatchField,
  OrderBatch,
  OrderItemValue,
  PublicOrderFormErrors,
  SubmissionCreateResponse,
} from "@/shared/types";
import {
  ArrowLeftIcon,
  CheckIcon,
  SparklesIcon,
  WalletIcon,
} from "@/shared/components/icons";
import {
  FieldError,
  focusField,
  inputClass,
  itemErrorFieldId,
  Label,
  OrderItemCard,
  SectionTitle,
} from "@/features/orders/components/order-fields";
import { PublicFormFooter } from "@/features/public-form/components/public-form-footer";

type FormValues = {
  customerName: string;
  contact: string;
  notes: string;
  items: OrderItemValue[];
};

type SubmittedItem = {
  reference: string;
  product: string;
  size: string;
  color: string;
  quantity: number;
};

type SubmitResult = {
  customerName: string;
  batchTitle: string;
  items: SubmittedItem[];
};

const INITIAL_VALUES: FormValues = {
  customerName: "",
  contact: "",
  notes: "",
  items: [createOrderItem()],
};

const CORE_FIELD_IDS: Record<string, string> = {
  customerName: "batch-customer-name",
  contact: "batch-contact",
  notes: "batch-notes",
};

function AnswerField({
  field,
  value,
  error,
  onChange,
}: {
  field: BatchField;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `batch-answer-${field.id}`;
  const errorId = `${id}-error`;

  return (
    <div className={field.type === "textarea" ? "sm:col-span-2" : undefined}>
      <Label htmlFor={id} optional={!field.required}>
        {field.label}
      </Label>

      {field.type === "textarea" ? (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          rows={3}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="min-h-[80px] w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-[#C46F9E]/40 focus:outline-none focus:ring-2 focus:ring-[#C46F9E]/10"
        />
      ) : field.type === "select" ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={inputClass(error)}
        >
          <option value="">Pilih {field.label.toLowerCase()}…</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={
            field.type === "number"
              ? "number"
              : field.type === "date"
                ? "date"
                : "text"
          }
          inputMode={field.type === "number" ? "decimal" : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={inputClass(error)}
        />
      )}

      <FieldError id={errorId} message={error} />
    </div>
  );
}

function SuccessCard({
  result,
  onReset,
}: {
  result: SubmitResult;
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
            Pesananmu untuk batch <strong>{result.batchTitle}</strong> sudah masuk
            ke dashboard pemilik. Kami akan menghubungi lewat kontak yang kamu isi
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
                  <span className="text-[10px] font-semibold text-[#7A3E63]">{item.quantity} pcs</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-500">{item.size} · {item.color}</span>
                  <span className="font-mono text-[9px] text-zinc-400">{item.reference}</span>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-5 rounded-xl bg-sky-50 px-3 py-2.5 text-[11px] leading-relaxed text-sky-800 ring-1 ring-inset ring-sky-100">
            Pemilik akan mengonfirmasi detail, total, ongkir, dan instruksi pembayaran lewat chat.
          </p>

          <div className="mt-5">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#C46F9E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B25F8D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C46F9E]/40"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Isi pesanan lain
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClosedCard({ batch }: { batch: OrderBatch }) {
  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-[0_1px_2px_rgba(16,24,20,0.04)]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <SparklesIcon className="h-6 w-6" />
        </span>
        <h1 className="mt-3 text-lg font-bold text-[#7A3E63]">{batch.title}</h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          Form batch ini sudah ditutup, jadi pesanan baru tidak bisa dikirim.
          Hubungi pemilik chiessewby untuk info batch berikutnya.
        </p>
        {batch.description && (
          <p className="mt-3 rounded-xl bg-[#FBEFF2] px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
            {batch.description}
          </p>
        )}
        <Link
          href="/form"
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#C46F9E] px-4 text-sm font-semibold text-white transition hover:bg-[#B25F8D]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Buka form umum
        </Link>
      </div>
    </div>
  );
}

export function BatchOrderForm({
  batch,
  formSwitcher,
}: {
  batch: OrderBatch;
  formSwitcher?: ReactNode;
}) {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<PublicOrderFormErrors>({});
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const options = useMemo(() => batchProductOptions(batch), [batch]);
  const closed = batch.status !== "open";

  function update(field: keyof Omit<FormValues, "items">, value: string): void {
    setValues((previous) => ({ ...previous, [field]: value }));
    setServerMessage(null);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateItem(index: number, field: OrderItemField, value: string): void {
    setValues((previous) => ({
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



  function updateAnswer(fieldId: string, value: string): void {
    setAnswers((previous) => ({ ...previous, [fieldId]: value }));
    setServerMessage(null);
    setErrors((previous) => {
      if (!previous[fieldId]) return previous;
      const next = { ...previous };
      delete next[fieldId];
      return next;
    });
  }

  function focusError(key: string): void {
    focusField(
      itemErrorFieldId("batch-item", key) ??
        CORE_FIELD_IDS[key] ??
        `batch-answer-${key}`,
    );
  }


  function resetForm(): void {
    setValues(INITIAL_VALUES);
    setAnswers({});
    setErrors({});
    setServerMessage(null);
    setResult(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    const nextErrors: PublicOrderFormErrors = {};

    if (values.customerName.trim().length < 2) {
      nextErrors.customerName = "Nama minimal 2 karakter.";
    }
    if (!values.contact.trim()) {
      nextErrors.contact = "Nomor WhatsApp atau Instagram wajib diisi.";
    }
    if (values.notes.length > 500) {
      nextErrors.notes = "Catatan maksimal 500 karakter.";
    }

    values.items.forEach((item, index) => {
      Object.assign(
        nextErrors,
        validateOrderItem(item, options, "items", index),
      );
    });

    const answerEntries = Object.entries(answers)
      .map(([fieldId, value]) => ({ fieldId, value: value.trim() }))
      .filter((answer) => answer.value.length > 0);
    const answerValidation = validateBatchAnswers(batch, answerEntries);
    Object.assign(nextErrors, answerValidation.errors);

    setErrors(nextErrors);
    setServerMessage(null);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      focusError(firstInvalid);
      return;
    }

    setSubmitting(true);
    const submitted: SubmittedItem[] = [];
    const notes = values.notes.trim();

    try {
      for (const [index, item] of values.items.entries()) {
        const option = findProductOption(options, item.product);
        const payload = {
          batchSlug: batch.slug,
          customerName: values.customerName.trim(),
          contact: values.contact.trim(),
          productId: item.product,
          size: item.size.trim(),
          color: item.color.trim(),
          variant: orderItemVariant(item),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice || 0),
          notes: notes || undefined,
          answers: answerEntries,
        };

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
              if (field === "productId" || field === "product") {
                mapped[`items.${index}.product`] = message;
              } else if (["size", "color", "quantity"].includes(field)) {
                mapped[`items.${index}.${field}`] = message;
              } else {
                mapped[field] = message;
              }
            }
            setErrors(mapped);
            setServerMessage(
              `Item ${index + 1} gagal: ${data.message}${
                submitted.length > 0
                  ? ` ${submitted.length} item sebelumnya sudah terkirim.`
                  : ""
              }`,
            );
            if (Object.keys(mapped).length > 0) {
              focusError(Object.keys(mapped)[0]);
            }
            return;
          }

          if (!response.ok) {
            setServerMessage("Pengajuan gagal dikirim. Coba lagi sebentar.");
            return;
          }

          submitted.push({
            reference: data.reference,
            product: option?.name ?? item.product,
            size: payload.size,
            color: payload.color,
            quantity: payload.quantity,
          });
        } catch {
          setServerMessage(
            "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
          );
          return;
        }
      }

      setResult({
        customerName: values.customerName.trim(),
        batchTitle: batch.title,
        items: submitted,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="force-light min-h-screen bg-[#FFF7F8] text-zinc-900">
      <header className="bg-[#C46F9E] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/form" className="flex items-center gap-2.5">
            <Image src="/chiessewby-logo.jpg" alt="chiessewby" width={40} height={28} className="h-8 w-auto rounded-md bg-white/90 object-contain ring-1 ring-black/10 dark:ring-white/20" />
            <span>
              <span className="block text-sm font-bold tracking-tight">chiessewby</span>
              <span className="block text-[9px] font-semibold uppercase tracking-[0.2em] text-white/60">Form Pre-Order</span>
            </span>
          </Link>

          <span className="hidden max-w-[220px] truncate rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/70 sm:block">
            {batch.title}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {formSwitcher && <div className="mb-6">{formSwitcher}</div>}
        {result ? (
          <SuccessCard result={result} onReset={resetForm} />
        ) : closed ? (
          <ClosedCard batch={batch} />
        ) : (
          <>
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#F6D77A]/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C89A12] ring-1 ring-inset ring-[#F2C14E]/30">
                <SparklesIcon className="h-3 w-3" />
                Form batch custom
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#7A3E63] sm:text-4xl">
                {batch.title}
              </h1>
              {batch.description && (
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">
                  {batch.description}
                </p>
              )}

              <ul className="mt-4 flex flex-wrap gap-2">
                <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-200">
                  <CheckIcon className="h-3 w-3 text-emerald-600" />
                  {batch.products.length} produk batch
                </li>
                {batch.fields.length > 0 && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-200">
                    <CheckIcon className="h-3 w-3 text-emerald-600" />
                    {batch.fields.length} pertanyaan custom
                  </li>
                )}
                {batch.deadline && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-200">
                    <CheckIcon className="h-3 w-3 text-emerald-600" />
                    Tutup {formatShortDate(batch.deadline)}
                  </li>
                )}
              </ul>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
            >
              <div className="space-y-4">
                <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <SectionTitle step="01" title="Data pelanggan" />
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label htmlFor="batch-customer-name">Nama lengkap</Label>
                      <input
                        id="batch-customer-name"
                        type="text"
                        value={values.customerName}
                        onChange={(event) =>
                          update("customerName", event.target.value)
                        }
                        placeholder="Contoh: Sinta Maharani"
                        autoComplete="name"
                        aria-invalid={Boolean(errors.customerName)}
                        aria-describedby={
                          errors.customerName
                            ? "batch-customer-name-error"
                            : undefined
                        }
                        className={inputClass(errors.customerName)}
                      />
                      <FieldError
                        id="batch-customer-name-error"
                        message={errors.customerName}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label htmlFor="batch-contact">Nomor WhatsApp</Label>
                      <input
                        id="batch-contact"
                        type="text"
                        value={values.contact}
                        onChange={(event) =>
                          update("contact", event.target.value)
                        }
                        placeholder="0812-3456-7890"
                        autoComplete="tel"
                        aria-invalid={Boolean(errors.contact)}
                        aria-describedby={
                          errors.contact ? "batch-contact-error" : undefined
                        }
                        className={inputClass(errors.contact)}
                      />
                      <FieldError
                        id="batch-contact-error"
                        message={errors.contact}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label htmlFor="batch-notes" optional>
                        Catatan (termasuk alamat pengiriman)
                      </Label>
                      <textarea
                        id="batch-notes"
                        value={values.notes}
                        onChange={(event) => update("notes", event.target.value)}
                        placeholder="Alamat lengkap, permintaan khusus, atau tenggat"
                        rows={2}
                        className="min-h-[40px] w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-[#C46F9E]/40 focus:outline-none focus:ring-2 focus:ring-[#C46F9E]/10"
                      />
                      <FieldError
                        id="batch-notes-error"
                        message={errors.notes}
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <SectionTitle step="02" title="Item pesanan" />
                  <p className="-mt-2 mb-3 text-[10px] leading-relaxed text-zinc-400">
                    Isi detail produk yang kamu pesan.
                  </p>

                  <div className="space-y-3">
                    {values.items.map((item, index) => (
                      <OrderItemCard
                        key={index}
                        prefix="batch-item"
                        index={index}
                        item={item}
                        options={options}
                        errors={errors}
                        onChange={(field, value) =>
                          updateItem(index, field, value)
                        }
                        canRemove={false}
                        showHeader={false}
                      />
                    ))}
                  </div>
                </section>

                {batch.fields.length > 0 && (
                  <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                    <SectionTitle step="03" title="Pertanyaan batch" />
                    <p className="-mt-2 mb-3 text-[10px] leading-relaxed text-zinc-400">
                      Pertanyaan ini dibuat khusus oleh pemilik untuk batch{" "}
                      {batch.title}.
                    </p>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      {batch.fields.map((field) => (
                        <AnswerField
                          key={field.id}
                          field={field}
                          value={answers[field.id] ?? ""}
                          error={errors[field.id]}
                          onChange={(value) => updateAnswer(field.id, value)}
                        />
                      ))}
                    </div>
                  </section>
                )}

              </div>

              <aside className="lg:sticky lg:top-6">
                <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDECEF] text-[#7A3E63]">
                      <WalletIcon className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold text-[#7A3E63]">
                      Ringkasan batch
                    </h2>
                  </div>

                  <p className="mt-2 truncate rounded-lg bg-[#FBEFF2] px-2.5 py-1.5 text-[10px] font-semibold text-zinc-600">
                    {batch.title}
                  </p>

                  <div className="mt-3 space-y-2 text-xs">
                    {values.items.map((item, index) => (
                      <div key={index} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-zinc-800">{item.product || "Nama produk"}</p>
                          <p className="text-[10px] text-zinc-400">{item.size || "Size"} · {item.color || "Warna"}</p>
                        </div>
                        <span className="shrink-0 font-semibold text-zinc-900">{item.quantity || 0} pcs</span>
                      </div>
                    ))}
                  </div>

                  <p className="mt-3 rounded-lg bg-[#FBEFF2] px-2.5 py-2 text-[10px] leading-relaxed text-zinc-500">
                    Total harga, DP, ongkir, dan instruksi pembayaran akan dikonfirmasi pemilik lewat chat.
                  </p>

                  {serverMessage && (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-medium text-red-700"
                    >
                      {serverMessage}
                    </p>
                  )}

                  {Object.keys(errors).length > 0 && !serverMessage && (
                    <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-medium text-red-700">
                      Periksa kembali kolom bertanda merah sebelum mengirim.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#C46F9E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B25F8D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C46F9E]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      "Mengirim…"
                    ) : (
                      <>
                        <CheckIcon className="h-4 w-4" />
                        Kirim Pesanan
                      </>
                    )}
                  </button>
                </div>
              </aside>
            </form>
          </>
        )}
      </main>

      <PublicFormFooter note={`Form batch • ${batch.title}`} />
    </div>
  );
}
