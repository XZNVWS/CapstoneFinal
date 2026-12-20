"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { slugify } from "@/features/batches/lib/batch";
import { formatShortDate } from "@/shared/lib/format";
import { tr, useLocale, type Locale } from "@/shared/lib/i18n";
import { normalizeVariantOptions } from "@/features/orders/lib/order-items";
import {
  BATCH_FIELD_TYPES,
  BATCH_STATUSES,
  type BatchFieldType,
  type BatchStatus,
  type OrderBatch,
} from "@/shared/types";
import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  ExternalLinkIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
} from "@/shared/components/icons";
import { useOrders } from "@/features/orders/components/orders-provider";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";

type Flash = { type: "success" | "error"; message: string };

/* ----- DATA STATIS ( Lokal ) ----- */
const BATCH_STORAGE_KEY = "kriyatrack.batches.local.v1";

const LOCAL_BATCHES: OrderBatch[] = [
  {
    id: "batch-001",
    title: "Batch Open PO Desember 2026",
    slug: "open-po-desember",
    description: "Batch produk utama akhir tahun",
    status: "open" as BatchStatus,
    deadline: "2026-12-31",
    products: [
      {
        id: "prod-001",
        name: "Bordir Kemeja",
        price: 50000,
        description: "Kemeja formal",
        sizes: ["S", "M", "L", "XL"],
        colors: ["Putih", "Hitam"],
      },
    ],
    fields: [
      { id: "field-001", label: "Nama Bordir", type: "text", required: true, placeholder: "Contoh: Budi", options: [] },
    ],
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
  {
    id: "batch-002",
    title: "Batch Produksi Kasual",
    slug: "produkasial",
    description: "Produksi casual hari-hari",
    status: "closed" as BatchStatus,
    deadline: "2026-12-15",
    products: [
      {
        id: "prod-002",
        name: "Kaos Polos",
        price: 35000,
        description: "Kaos cotton",
        sizes: ["M", "L"],
        colors: ["Biru", "Putih"],
      },
    ],
    fields: [],
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
];

type ProductRow = {
  id: string;
  name: string;
  price: number;
  description: string;
  sizes: string;
  colors: string;
};

type FieldRow = {
  id: string;
  label: string;
  type: BatchFieldType;
  required: boolean;
  placeholder: string;
  options: string;
};

type BatchFormState = {
  id: string | null;
  title: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  deadline: string;
  status: BatchStatus;
  products: ProductRow[];
  fields: FieldRow[];
};

function fieldTypeLabel(type: BatchFieldType, locale: Locale): string {
  switch (type) {
    case "text":
      return tr(locale, "Teks singkat", "Short text");
    case "textarea":
      return tr(locale, "Teks panjang", "Long text");
    case "number":
      return tr(locale, "Angka", "Number");
    case "select":
      return tr(locale, "Pilihan (dropdown)", "Choice (dropdown)");
    case "date":
      return tr(locale, "Tanggal", "Date");
  }
}

function batchStatusLabel(status: BatchStatus, locale: Locale): string {
  switch (status) {
    case "draft":
      return tr(locale, "Draf", "Draft");
    case "open":
      return tr(locale, "Dibuka", "Open");
    case "closed":
      return tr(locale, "Ditutup", "Closed");
  }
}

const STATUS_STYLES: Record<BatchStatus, string> = {
  draft: "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 ring-zinc-200",
  open: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 ring-emerald-200",
  closed: "bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 ring-amber-200",
};

function makeId(prefix: string): string {
  const suffix =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${suffix}`;
}

/** Menerima opsi yang ditulis satu per baris maupun dipisah koma. */
function parseVariantText(value: string): string[] {
  return normalizeVariantOptions(value.split(/[\n,]/));
}

function newProductRow(): ProductRow {
  return {
    id: makeId("product"),
    name: "",
    price: 0,
    description: "",
    sizes: "",
    colors: "",
  };
}

function newFieldRow(): FieldRow {
  return {
    id: makeId("field"),
    label: "",
    type: "text",
    required: false,
    placeholder: "",
    options: "",
  };
}

function emptyForm(): BatchFormState {
  return {
    id: null,
    title: "",
    slug: "",
    slugTouched: false,
    description: "",
    deadline: "",
    status: "open",
    products: [newProductRow()],
    fields: [],
  };
}

function formFromBatch(batch: OrderBatch): BatchFormState {
  return {
    id: batch.id,
    title: batch.title,
    slug: batch.slug,
    slugTouched: true,
    description: batch.description,
    deadline: batch.deadline,
    status: batch.status,
    products: batch.products.map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      description: product.description ?? "",
      sizes: (product.sizes ?? []).join("\n"),
      colors: (product.colors ?? []).join("\n"),
    })),
    fields: batch.fields.map((field) => ({
      id: field.id,
      label: field.label,
      type: field.type,
      required: field.required,
      placeholder: field.placeholder ?? "",
      options: (field.options ?? []).join("\n"),
    })),
  };
}

function fieldClass(error?: string): string {
  return `h-9 w-full rounded-lg border bg-white dark:bg-[#18212b] px-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:outline-none focus:ring-2 ${
    error
      ? "border-red-300 focus:border-red-400 focus:ring-red-100"
      : "border-zinc-200 dark:border-zinc-800 focus:border-forest/40 focus:ring-forest/10"
  }`;
}

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-[10px] font-medium text-red-600 dark:text-red-400">{message}</p>;
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mb-1 block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
      {children}
    </span>
  );
}

export function BatchManager() {
  const locale = useLocale();
  const { orders } = useOrders();
  const [batches, setBatches] = useState<OrderBatch[]>(LOCAL_BATCHES);
  const [loading, setLoading] = useState(false); // sudah local, jadi false
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editor, setEditor] = useState<BatchFormState | null>(null);
  const [editorErrors, setEditorErrors] = useState<Record<string, string>>({});
  const [editorMessage, setEditorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<{
    title: string;
    message: string;
    action: () => void;
  } | null>(null);

  // Load batch dari localStorage (local-only, tidak pakai API)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(BATCH_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setBatches(parsed as OrderBatch[]);
        }
      } catch {
        // Abaikan jika data local rusak, pakai default LOCAL_BATCHES
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Simpan batch ke localStorage setiap ada perubahan
  useEffect(() => {
    try {
      localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(batches));
    } catch {
      // Abaikan jika localStorage penuh/tidak tersedia
    }
  }, [batches]);

  useEffect(() => {
    if (!editor) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [editor]);

  const orderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) {
      if (!order.batch) continue;
      map.set(order.batch.id, (map.get(order.batch.id) ?? 0) + 1);
    }
    return map;
  }, [orders]);

  function openNew(): void {
    setEditor(emptyForm());
    setEditorErrors({});
    setEditorMessage(null);
  }

  function openEdit(batch: OrderBatch): void {
    setEditor(formFromBatch(batch));
    setEditorErrors({});
    setEditorMessage(null);
  }

  function closeEditor(): void {
    if (saving) return;
    setEditor(null);
    setEditorErrors({});
    setEditorMessage(null);
  }

  function updateTitle(value: string): void {
    setEditor((previous) =>
      previous
        ? {
            ...previous,
            title: value,
            slug: previous.slugTouched ? previous.slug : slugify(value),
          }
        : previous,
    );
    setEditorErrors({});
  }

  function updateSlug(value: string): void {
    setEditor((previous) =>
      previous
        ? { ...previous, slug: slugify(value), slugTouched: true }
        : previous,
    );
    setEditorErrors({});
  }

  function updateProductRow(id: string, patch: Partial<ProductRow>): void {
    setEditor((previous) =>
      previous
        ? {
            ...previous,
            products: previous.products.map((row) =>
              row.id === id ? { ...row, ...patch } : row,
            ),
          }
        : previous,
    );
    setEditorErrors({});
  }

  function addProductRow(): void {
    setEditor((previous) =>
      previous
        ? { ...previous, products: [...previous.products, newProductRow()] }
        : previous,
    );
  }

  function removeProductRow(id: string): void {
    const index = editor ? editor.products.findIndex((row) => row.id === id) : -1;
    if (index === -1) return;
    const label = tr(locale, `Produk ${index + 1}`, `Product ${index + 1}`);
    setConfirmRequest({
      title: tr(locale, `Hapus ${label}?`, `Delete ${label}?`),
      message: tr(
        locale,
        "Produk ini akan dihapus dari konfigurasi batch.",
        "This will remove the product from the batch configuration.",
      ),
      action: () => {
        setEditor((previous) =>
          previous
            ? {
                ...previous,
                products: previous.products.filter((row) => row.id !== id),
              }
            : previous,
        );
        setEditorErrors({});
      },
    });
  }

  function updateFieldRow(id: string, patch: Partial<FieldRow>): void {
    setEditor((previous) =>
      previous
        ? {
            ...previous,
            fields: previous.fields.map((row) =>
              row.id === id ? { ...row, ...patch } : row,
            ),
          }
        : previous,
    );
    setEditorErrors({});
  }

  function addFieldRow(): void {
    setEditor((previous) =>
      previous
        ? { ...previous, fields: [...previous.fields, newFieldRow()] }
        : previous,
    );
  }

  function removeFieldRow(id: string): void {
    const index = editor ? editor.fields.findIndex((row) => row.id === id) : -1;
    if (index === -1) return;
    const label = tr(locale, `Pertanyaan ${index + 1}`, `Question ${index + 1}`);
    setConfirmRequest({
      title: tr(locale, `Hapus ${label}?`, `Delete ${label}?`),
      message: tr(
        locale,
        "Pertanyaan ini akan dihapus dari batch.",
        "This will remove the question from the batch.",
      ),
      action: () => {
        setEditor((previous) =>
          previous
            ? { ...previous, fields: previous.fields.filter((row) => row.id !== id) }
            : previous,
        );
        setEditorErrors({});
      },
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    setSaving(true);
    setEditorMessage(null);
    setEditorErrors({});

    for (let i = 0; i < editor.products.length; i++) {
      if (!Number.isFinite(editor.products[i].price) || editor.products[i].price <= 0) {
        setEditorErrors((previous) => ({
          ...previous,
          [`product.${i}.price`]: tr(
            locale,
            "Harga per item harus lebih besar dari 0.",
            "Unit price must be greater than 0.",
          ),
        }));
        return;
      }
    }

    const payload = {
      title: editor.title,
      slug: editor.slug || slugify(editor.title),
      description: editor.description,
      deadline: editor.deadline,
      status: editor.status,
      products: editor.products.map((row) => ({
        id: row.id,
        name: row.name,
        price: row.price,
        description: row.description,
        sizes: parseVariantText(row.sizes),
        colors: parseVariantText(row.colors),
      })),
      fields: editor.fields.map((row) => ({
        id: row.id,
        label: row.label,
        type: row.type,
        required: row.required,
        placeholder: row.placeholder,
        options:
          row.type === "select"
            ? row.options
                .split("\n")
                .map((option) => option.trim())
                .filter((option) => option.length > 0)
            : [],
      })),
    };

    try {
      const now = new Date().toISOString();
      const saved: OrderBatch = {
        id: editor.id ?? makeId("batch"),
        title: payload.title,
        slug: payload.slug,
        description: payload.description,
        deadline: payload.deadline,
        status: payload.status,
        products: payload.products.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          description: p.description,
          sizes: p.sizes,
          colors: p.colors,
        })),
        fields: payload.fields,
        createdAt: editor.id
          ? (batches.find((b) => b.id === editor.id)?.createdAt ?? now)
          : now,
        updatedAt: now,
      };

      setBatches((previous) => {
        const exists = previous.some((batch) => batch.id === saved.id);
        return exists
          ? previous.map((batch) => (batch.id === saved.id ? saved : batch))
          : [saved, ...previous];
      });
      setEditor(null);
      setFlash({
        type: "success",
        message: editor.id
          ? tr(locale, "Batch berhasil diperbarui.", "Batch updated successfully.")
          : tr(locale, "Batch baru berhasil dibuat.", "New batch created successfully."),
      });
    } catch {
      setEditorMessage(
        tr(
          locale,
          "Batch gagal disimpan. Coba lagi.",
          "Failed to save batch. Please try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    batch: OrderBatch,
    status: BatchStatus,
  ): Promise<void> {
    setBusyId(batch.id);
    try {
      const saved: OrderBatch = { ...batch, status, updatedAt: new Date().toISOString() };
      setBatches((previous) =>
        previous.map((item) => (item.id === saved.id ? saved : item)),
      );
      setFlash({
        type: "success",
        message: tr(
          locale,
          `Batch "${saved.title}" kini ${batchStatusLabel(saved.status, locale).toLowerCase()}.`,
          `Batch "${saved.title}" is now ${batchStatusLabel(saved.status, locale).toLowerCase()}.`,
        ),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function removeBatch(batch: OrderBatch): Promise<void> {
    setConfirmRequest({
      title: tr(
        locale,
        `Hapus batch "${batch.title}"?`,
        `Delete batch "${batch.title}"?`,
      ),
      message: tr(
        locale,
        `Tautan form /form?batch=${batch.slug} tidak akan bisa dibuka lagi.`,
        `The /form?batch=${batch.slug} link will no longer be accessible.`,
      ),
      action: () => {
        void removeBatchNow(batch);
      },
    });
  }

  async function removeBatchNow(batch: OrderBatch): Promise<void> {
    setBusyId(batch.id);
    try {
      setBatches((previous) => previous.filter((item) => item.id !== batch.id));
      setFlash({
        type: "success",
        message: tr(locale, "Batch dihapus.", "Batch deleted."),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function copyUrl(id: string, path: string): Promise<void> {
    const link = `${window.location.origin}${path}`;

    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setFlash({
        type: "error",
        message: tr(
          locale,
          `Gagal menyalin otomatis. Link: ${link}`,
          `Failed to copy automatically. Link: ${link}`,
        ),
      });
    }
  }

  function copyLink(batch: OrderBatch): Promise<void> {
    return copyUrl(batch.id, `/form?batch=${batch.slug}`);
  }

  return (
    <div>
      <ConfirmDialog
        open={Boolean(confirmRequest)}
        title={confirmRequest?.title ?? ""}
        message={confirmRequest?.message ?? ""}
        confirmLabel={confirmRequest ? tr(locale, "Hapus", "Delete") : undefined}
        destructive
        onConfirm={() => {
          if (confirmRequest) confirmRequest.action();
          setConfirmRequest(null);
        }}
        onCancel={() => setConfirmRequest(null)}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">
            {tr(locale, "KriyaTrack • Periode Open PO", "KriyaTrack • Open PO Period")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-forest dark:text-zinc-100 sm:text-[28px]">
            {tr(locale, "Form & Batch", "Forms & Batches")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Atur periode pembukaan dan penutupan tiap batch, produk, pertanyaan custom, serta tautan form publik yang dibagikan ke pelanggan.",
              "Set the opening and closing period for each batch, products, custom questions, and the public form link shared with customers.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-forest-700 dark:hover:bg-[#4a6580]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            {tr(locale, "Batch baru", "New batch")}
          </button>
        </div>
      </div>

      <section className="mt-4 flex flex-col gap-3 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cream dark:bg-[#243241] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-forest dark:text-zinc-100">
              {tr(locale, "Form publik umum", "General public form")}
            </span>
            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">/form</span>
          </div>
          <p className="mt-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {tr(
              locale,
              "Form Katalog Utama & Daftar Batch Terbuka",
              "Main Catalog Form & Open Batch List",
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Satu tautan publik untuk pelanggan memilih katalog umum atau batch yang sedang dibuka.",
              "One public link for customers to choose the general catalog or a currently open batch.",
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyUrl("public-form", "/form")}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
          >
            {copiedId === "public-form"
              ? tr(locale, "Tersalin!", "Copied!")
              : tr(locale, "Salin link", "Copy link")}
          </button>
          <Link
            href="/form"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
          >
            <ExternalLinkIcon className="h-3.5 w-3.5" />
            {tr(locale, "Buka form", "Open form")}
          </Link>
        </div>
      </section>

      {flash && (
        <div
          role={flash.type === "error" ? "alert" : "status"}
          className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[11px] ${
            flash.type === "error"
              ? "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-800"
              : "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300"
          }`}
        >
          {flash.type === "error" ? (
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p className="flex-1">{flash.message}</p>
          <button
            type="button"
            onClick={() => setFlash(null)}
            aria-label={tr(locale, "Tutup notifikasi", "Close notification")}
            className="flex h-5 w-5 items-center justify-center rounded text-current/70 transition hover:bg-black/5"
          >
            <CloseIcon className="h-3 w-3" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="mt-5 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-5 text-center">
          <p className="text-sm font-semibold text-red-800">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(false);
              setLoadError(null);
            }}
            className="mt-3 inline-flex h-9 items-center justify-center rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-[11px] font-semibold text-white"
          >
            {tr(locale, "Coba lagi", "Try again")}
          </button>
        </div>
      ) : batches.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white/60 px-6 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cream dark:bg-[#243241] text-forest dark:text-zinc-100">
            <SparklesIcon className="h-6 w-6" />
          </span>
          <h2 className="mt-3 text-sm font-semibold text-forest dark:text-zinc-100">
            {tr(locale, "Belum ada batch custom", "No custom batches yet")}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            {tr(
              locale,
              "Buat batch pertama untuk menentukan produk, pertanyaan, dan tenggat form pelanggan.",
              "Create your first batch to set products, questions, and the customer form deadline.",
            )}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-[11px] font-semibold text-white"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            {tr(locale, "Buat batch pertama", "Create first batch")}
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {batches.map((batch) => {
            const busy = busyId === batch.id;
            const count = orderCounts.get(batch.id) ?? 0;

            return (
              <article
                key={batch.id}
                className="flex flex-col rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#18212b] p-4 shadow-[0_1px_2px_rgba(16,24,20,0.04)] sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${STATUS_STYLES[batch.status]}`}
                      >
                        {batchStatusLabel(batch.status, locale)}
                      </span>
                      <span className="truncate font-mono text-[9px] text-zinc-400 dark:text-zinc-500">
                        /form?batch={batch.slug}
                      </span>
                    </div>
                    <h2 className="mt-1.5 truncate text-sm font-semibold text-forest dark:text-zinc-100">
                      {batch.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 min-h-[28px] text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {batch.description ||
                        tr(locale, "Tanpa deskripsi batch.", "No batch description.")}
                    </p>
                  </div>
                  <SparklesIcon className="h-5 w-5 shrink-0 text-terracotta/50" />
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 px-3 py-2 text-center">
                  <div>
                    <dt className="text-[9px] text-zinc-400 dark:text-zinc-500">
                      {tr(locale, "Produk", "Products")}
                    </dt>
                    <dd className="text-xs font-bold text-forest dark:text-zinc-100">
                      {batch.products.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] text-zinc-400 dark:text-zinc-500">
                      {tr(locale, "Pertanyaan", "Questions")}
                    </dt>
                    <dd className="text-xs font-bold text-forest dark:text-zinc-100">
                      {batch.fields.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] text-zinc-400 dark:text-zinc-500">
                      {tr(locale, "Pesanan masuk", "Incoming orders")}
                    </dt>
                    <dd className="text-xs font-bold text-forest dark:text-zinc-100">{count}</dd>
                  </div>
                </dl>

                <p className="mt-2 text-[10px] text-zinc-400 dark:text-zinc-500">
                  {batch.deadline
                    ? tr(
                        locale,
                        `Tutup ${formatShortDate(batch.deadline, locale)}`,
                        `Closes ${formatShortDate(batch.deadline, locale)}`,
                      )
                    : tr(locale, "Tanpa tenggat", "No deadline")}
                  {" • "}
                  {tr(locale, "diperbarui", "updated")} {formatShortDate(batch.updatedAt, locale)}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyLink(batch)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
                  >
                    {copiedId === batch.id ? (
                      <CheckIcon className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <ExternalLinkIcon className="h-3 w-3" />
                    )}
                    {copiedId === batch.id
                      ? tr(locale, "Tersalin", "Copied")
                      : tr(locale, "Salin link", "Copy link")}
                  </button>
                  <Link
                    href={`/form?batch=${batch.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
                  >
                    {tr(locale, "Buka form", "Open form")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => openEdit(batch)}
                    className="inline-flex h-7 items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
                  >
                    {tr(locale, "Edit", "Edit")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void updateStatus(
                        batch,
                        batch.status === "open" ? "closed" : "open",
                      )
                    }
                    className={`inline-flex h-7 items-center rounded-lg px-2 text-[10px] font-semibold transition disabled:opacity-50 ${
                      batch.status === "open"
                        ? "border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 hover:bg-amber-100"
                        : "border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                    }`}
                  >
                    {batch.status === "open"
                      ? tr(locale, "Tutup", "Close")
                      : tr(locale, "Buka", "Open")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeBatch(batch)}
                    aria-label={tr(
                      locale,
                      `Hapus batch ${batch.title}`,
                      `Delete batch ${batch.title}`,
                    )}
                    className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 dark:text-zinc-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editor && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="batch-editor-title"
            className="relative my-2 w-full max-w-3xl rounded-2xl bg-white dark:bg-[#18212b] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3 sm:px-5">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Form builder", "Form builder")}
                </p>
                <h2
                  id="batch-editor-title"
                  className="text-sm font-semibold text-forest dark:text-zinc-100"
                >
                  {editor.id
                    ? tr(locale, "Edit batch", "Edit batch")
                    : tr(locale, "Batch baru", "New batch")}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                aria-label={tr(locale, "Tutup editor batch", "Close batch editor")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 dark:text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-[#1d2833] hover:text-zinc-700"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 px-4 py-4 sm:px-5">
              <section>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                  {tr(locale, "Informasi batch", "Batch information")}
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <FieldLabel>{tr(locale, "Judul batch *", "Batch title *")}</FieldLabel>
                    <input
                      type="text"
                      value={editor.title}
                      onChange={(event) => updateTitle(event.target.value)}
                      placeholder={tr(
                        locale,
                        "Contoh: Open PO Februari 2027",
                        "Example: Open PO February 2027",
                      )}
                      className={fieldClass(editorErrors.title)}
                    />
                    <ErrorText message={editorErrors.title} />
                  </label>

                  <label className="block">
                    <FieldLabel>{tr(locale, "Slug tautan *", "Link slug *")}</FieldLabel>
                    <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] pl-2 text-[10px] text-zinc-400 dark:text-zinc-500 focus-within:border-forest/40">
                      <span className="shrink-0">/form?batch=</span>
                      <input
                        type="text"
                        value={editor.slug}
                        onChange={(event) => updateSlug(event.target.value)}
                        placeholder={tr(locale, "open-po-februari", "open-po-february")}
                        className="h-9 w-full rounded-r-lg bg-transparent px-1 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                      />
                    </div>
                    <ErrorText message={editorErrors.slug} />
                  </label>

                  <label className="block">
                    <FieldLabel>
                      {tr(locale, "Tutup batch (opsional)", "Close batch (optional)")}
                    </FieldLabel>
                    <input
                      type="date"
                      value={editor.deadline}
                      onChange={(event) =>
                        setEditor((previous) =>
                          previous
                            ? { ...previous, deadline: event.target.value }
                            : previous,
                        )
                      }
                      className={fieldClass(editorErrors.deadline)}
                    />
                    <ErrorText message={editorErrors.deadline} />
                  </label>

                  <label className="block sm:col-span-2">
                    <FieldLabel>
                      {tr(locale, "Deskripsi singkat", "Short description")}
                    </FieldLabel>
                    <textarea
                      value={editor.description}
                      onChange={(event) =>
                        setEditor((previous) =>
                          previous
                            ? { ...previous, description: event.target.value }
                            : previous,
                        )
                      }
                      rows={2}
                      placeholder={tr(
                        locale,
                        "Info tema batch, bahan, atau catatan penting untuk pelanggan.",
                        "Info on batch theme, materials, or important notes for customers.",
                      )}
                      className="min-h-[56px] w-full resize-y rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
                    />
                    <ErrorText message={editorErrors.description} />
                  </label>

                  <label className="block">
                    <FieldLabel>{tr(locale, "Status", "Status")}</FieldLabel>
                    <select
                      value={editor.status}
                      onChange={(event) =>
                        setEditor((previous) =>
                          previous
                            ? {
                                ...previous,
                                status: event.target.value as BatchStatus,
                              }
                            : previous,
                        )
                      }
                      className={fieldClass(editorErrors.status)}
                    >
                      {BATCH_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {batchStatusLabel(status, locale)}
                        </option>
                      ))}
                    </select>
                    <ErrorText message={editorErrors.status} />
                  </label>
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                      {tr(locale, "Produk batch", "Batch products")}
                    </h3>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                      {tr(
                        locale,
                        "Nama produk, size, dan warna di sini dipakai sebagai opsi form.",
                        "Product names, sizes, and colors here are used as form options.",
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addProductRow}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
                  >
                    <PlusIcon className="h-3 w-3" />
                    {tr(locale, "Produk", "Product")}
                  </button>
                </div>
                <ErrorText message={editorErrors.products} />

                <div className="mt-2 space-y-2">
                  {editor.products.map((row, index) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                          {tr(locale, `Produk ${index + 1}`, `Product ${index + 1}`)}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeProductRow(row.id)}
                          aria-label={tr(
                            locale,
                            `Hapus produk ${index + 1}`,
                            `Delete product ${index + 1}`,
                          )}
                          className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 dark:text-zinc-500 transition hover:bg-white hover:text-red-600"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px]">
                        <label className="block">
                          <FieldLabel>
                            {tr(locale, "Nama produk *", "Product name *")}
                          </FieldLabel>
                          <input
                            type="text"
                            value={row.name}
                            onChange={(event) =>
                              updateProductRow(row.id, {
                                name: event.target.value,
                              })
                            }
                            placeholder="Blouse Linen Sage"
                            className={fieldClass(
                              editorErrors[`product.${index}.name`],
                            )}
                          />
                          <ErrorText
                            message={editorErrors[`product.${index}.name`]}
                          />
                        </label>

                      </div>

                      <label className="mt-2 block">
                        <FieldLabel>
                          {tr(locale, "Keterangan (opsional)", "Description (optional)")}
                        </FieldLabel>
                        <input
                          type="text"
                          value={row.description}
                          onChange={(event) =>
                            updateProductRow(row.id, {
                              description: event.target.value,
                            })
                          }
                          placeholder={tr(
                            locale,
                            "Bahan, ukuran, atau detail singkat",
                            "Material, size, or a short detail",
                          )}
                          className={fieldClass(
                            editorErrors[`product.${index}.description`],
                          )}
                        />
                        <ErrorText
                          message={editorErrors[`product.${index}.description`]}
                        />
                      </label>

                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="block">
                          <FieldLabel>
                            {tr(
                              locale,
                              "Opsi Size (baris atau koma)",
                              "Size Options (line or comma)",
                            )}
                          </FieldLabel>
                          <textarea
                            rows={2}
                            value={row.sizes}
                            onChange={(event) =>
                              updateProductRow(row.id, {
                                sizes: event.target.value,
                              })
                            }
                            placeholder={tr(
                              locale,
                              "S, M, L, XL — atau All Size",
                              "S, M, L, XL — or All Size",
                            )}
                            className="min-h-[54px] w-full resize-y rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:outline-none focus:ring-2 focus:ring-forest/10"
                          />
                          <ErrorText
                            message={editorErrors[`product.${index}.sizes`]}
                          />
                        </label>
                        <label className="block">
                          <FieldLabel>
                            {tr(
                              locale,
                              "Opsi Varian Warna (baris atau koma)",
                              "Color Variant Options (line or comma)",
                            )}
                          </FieldLabel>
                          <textarea
                            rows={2}
                            value={row.colors}
                            onChange={(event) =>
                              updateProductRow(row.id, {
                                colors: event.target.value,
                              })
                            }
                            placeholder="Sage, Butter, Ivory"
                            className="min-h-[54px] w-full resize-y rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:outline-none focus:ring-2 focus:ring-forest/10"
                          />
                          <ErrorText
                            message={editorErrors[`product.${index}.colors`]}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                      {tr(locale, "Pertanyaan custom", "Custom questions")}
                    </h3>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                      {tr(
                        locale,
                        "Tambahkan pertanyaan khusus di luar empat field item, mis. nama bordir atau tenggat.",
                        "Add special questions beyond the four item fields, e.g. embroidery name or deadline.",
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addFieldRow}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:border-forest/30 dark:hover:border-zinc-500 hover:text-forest dark:hover:text-white"
                  >
                    <PlusIcon className="h-3 w-3" />
                    {tr(locale, "Pertanyaan", "Question")}
                  </button>
                </div>
                <ErrorText message={editorErrors.fields} />

                {editor.fields.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 px-3 py-3 text-[10px] text-zinc-400 dark:text-zinc-500">
                    {tr(
                      locale,
                      "Belum ada pertanyaan custom. Form tetap bisa dipakai dengan kolom standar.",
                      "No custom questions yet. The form can still be used with the standard fields.",
                    )}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {editor.fields.map((row, index) => (
                      <div
                        key={row.id}
                        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#F4F0E8/70] dark:bg-[#1d2833]/70 p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                            {tr(locale, `Pertanyaan ${index + 1}`, `Question ${index + 1}`)}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeFieldRow(row.id)}
                            aria-label={tr(
                              locale,
                              `Hapus pertanyaan ${index + 1}`,
                              `Delete question ${index + 1}`,
                            )}
                            className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 dark:text-zinc-500 transition hover:bg-white hover:text-red-600"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-1.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px]">
                          <label className="block">
                            <FieldLabel>
                              {tr(locale, "Label pertanyaan *", "Question label *")}
                            </FieldLabel>
                            <input
                              type="text"
                              value={row.label}
                              onChange={(event) =>
                                updateFieldRow(row.id, {
                                  label: event.target.value,
                                })
                              }
                              placeholder={tr(locale, "Ukuran", "Size")}
                              className={fieldClass(
                                editorErrors[`field.${index}.label`],
                              )}
                            />
                            <ErrorText
                              message={editorErrors[`field.${index}.label`]}
                            />
                          </label>
                          <label className="block">
                            <FieldLabel>{tr(locale, "Tipe", "Type")}</FieldLabel>
                            <select
                              value={row.type}
                              onChange={(event) =>
                                updateFieldRow(row.id, {
                                  type: event.target.value as BatchFieldType,
                                })
                              }
                              className={fieldClass(
                                editorErrors[`field.${index}.type`],
                              )}
                            >
                              {BATCH_FIELD_TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {fieldTypeLabel(type, locale)}
                                </option>
                              ))}
                            </select>
                            <ErrorText
                              message={editorErrors[`field.${index}.type`]}
                            />
                          </label>
                        </div>

                        <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                          <label className="block">
                            <FieldLabel>
                              {tr(locale, "Placeholder (opsional)", "Placeholder (optional)")}
                            </FieldLabel>
                            <input
                              type="text"
                              value={row.placeholder}
                              onChange={(event) =>
                                updateFieldRow(row.id, {
                                  placeholder: event.target.value,
                                })
                              }
                              placeholder={tr(
                                locale,
                                "Contoh: S / M / L",
                                "Example: S / M / L",
                              )}
                              className={fieldClass(
                                editorErrors[`field.${index}.placeholder`],
                              )}
                            />
                            <ErrorText
                              message={
                                editorErrors[`field.${index}.placeholder`]
                              }
                            />
                          </label>

                          <label className="flex items-end gap-1.5 pb-1.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                            <input
                              type="checkbox"
                              checked={row.required}
                              onChange={(event) =>
                                updateFieldRow(row.id, {
                                  required: event.target.checked,
                                })
                              }
                              className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-700 accent-forest"
                            />
                            {tr(locale, "Wajib diisi", "Required")}
                          </label>
                        </div>

                        {row.type === "select" && (
                          <label className="mt-2 block">
                            <FieldLabel>
                              {tr(
                                locale,
                                "Opsi (satu per baris) *",
                                "Options (one per line) *",
                              )}
                            </FieldLabel>
                            <textarea
                              value={row.options}
                              onChange={(event) =>
                                updateFieldRow(row.id, {
                                  options: event.target.value,
                                })
                              }
                              rows={3}
                              placeholder={"S\nM\nL\nXL"}
                              className="min-h-[60px] w-full resize-y rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
                            />
                            <ErrorText
                              message={editorErrors[`field.${index}.options`]}
                            />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {editorMessage && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-2.5 py-2 text-[10px] font-medium text-red-700 dark:text-red-300"
                >
                  {editorMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  {tr(
                    locale,
                    "Perubahan langsung berlaku pada tautan form batch ini.",
                    "Changes take effect immediately on this batch's form link.",
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeEditor}
                    disabled={saving}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18212b] px-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 transition hover:bg-zinc-50 dark:hover:bg-[#1d2833] disabled:opacity-50"
                  >
                    {tr(locale, "Batal", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest dark:bg-[#3d566b] px-3.5 text-[11px] font-semibold text-white transition hover:bg-forest-700 dark:hover:bg-[#4a6580] disabled:opacity-60"
                  >
                    {saving ? (
                      tr(locale, "Menyimpan…", "Saving…")
                    ) : (
                      <>
                        <CheckIcon className="h-3.5 w-3.5" />
                        {editor.id
                          ? tr(locale, "Simpan perubahan", "Save changes")
                          : tr(locale, "Buat batch", "Create batch")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
