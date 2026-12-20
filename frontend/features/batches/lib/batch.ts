import { normalizeVariantOptions } from "@/features/orders/lib/order-items";
import {
  BATCH_FIELD_TYPES,
  BATCH_STATUSES,
  type BatchAnswer,
  type BatchField,
  type BatchFieldType,
  type BatchProduct,
  type BatchStatus,
  type OrderBatch,
} from "@/shared/types";

export const BATCH_LIMITS = {
  title: 80,
  slug: 60,
  description: 400,
  products: 20,
  fields: 15,
  text: 300,
  textarea: 1000,
} as const;

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  draft: "Draf",
  open: "Dibuka",
  closed: "Ditutup",
};

/** Bagian batch yang boleh diubah lewat API (tanpa id/timestamp). */
export type BatchDraft = Omit<OrderBatch, "id" | "createdAt" | "updatedAt">;

export type BatchInputResult =
  | { ok: true; draft: BatchDraft }
  | { ok: false; message: string; errors: Record<string, string> };

export type BatchAnswerInput = {
  fieldId: string;
  value: string;
};

export type BatchAnswerValidation = {
  answers: BatchAnswer[];
  errors: Record<string, string>;
};

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Membuat slug URL yang aman dari judul batch. */
export function slugify(value: string): string {
  const base = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, BATCH_LIMITS.slug);

  return base || "batch";
}

function readId(value: unknown, fallback: string, used: Set<string>): string {
  const candidate = readText(value);
  let id = /^[A-Za-z0-9_-]{3,64}$/.test(candidate) ? candidate : fallback;

  if (used.has(id)) {
    let counter = 2;
    while (used.has(`${id}-${counter}`)) counter += 1;
    id = `${id}-${counter}`;
  }

  used.add(id);
  return id;
}

export function isValidBatchDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isFieldType(value: unknown): value is BatchFieldType {
  return BATCH_FIELD_TYPES.some((type) => type === value);
}

function isBatchStatus(value: unknown): value is BatchStatus {
  return BATCH_STATUSES.some((status) => status === value);
}

/**
 * Validasi dan normalisasi input batch dari dashboard. Dipakai di sisi server
 * agar payload klien tidak bisa menyelipkan produk/harga yang tidak valid.
 */
export function parseBatchInput(value: unknown): BatchInputResult {
  if (!value || typeof value !== "object") {
    return {
      ok: false,
      message: "Data batch tidak valid.",
      errors: { title: "Data batch tidak valid." },
    };
  }

  const record = value as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const title = readText(record.title);
  if (title.length < 3) {
    errors.title = "Judul batch minimal 3 karakter.";
  } else if (title.length > BATCH_LIMITS.title) {
    errors.title = `Judul maksimal ${BATCH_LIMITS.title} karakter.`;
  }

  const rawSlug = readText(record.slug);
  const slug = slugify(rawSlug || title);
  if (slug.length < 3) {
    errors.slug = "Slug minimal 3 karakter (huruf/angka).";
  }

  const description = readText(record.description);
  if (description.length > BATCH_LIMITS.description) {
    errors.description = `Deskripsi maksimal ${BATCH_LIMITS.description} karakter.`;
  }

  const deadline = readText(record.deadline);
  if (deadline && !isValidBatchDate(deadline)) {
    errors.deadline = "Tanggal penutupan tidak valid.";
  }

  const status = isBatchStatus(record.status) ? record.status : "draft";
  if (!isBatchStatus(record.status)) {
    errors.status = "Status batch tidak valid.";
  }

  const rawProducts = Array.isArray(record.products) ? record.products : [];
  if (rawProducts.length === 0) {
    errors.products = "Tambahkan minimal satu produk.";
  } else if (rawProducts.length > BATCH_LIMITS.products) {
    errors.products = `Maksimal ${BATCH_LIMITS.products} produk per batch.`;
  }

  const usedProductIds = new Set<string>();
  const products: BatchProduct[] = [];

  rawProducts.slice(0, BATCH_LIMITS.products).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      errors[`product.${index}.name`] = "Data produk tidak valid.";
      return;
    }

    const item = entry as Record<string, unknown>;
    const name = readText(item.name);
    const price = Math.max(0, Math.round(Number(item.price) || 0));
    const detail = readText(item.description);

    if (name.length < 2) {
      errors[`product.${index}.name`] = "Nama produk minimal 2 karakter.";
    } else if (name.length > 80) {
      errors[`product.${index}.name`] = "Nama produk maksimal 80 karakter.";
    }

    if (price > 100_000_000) {
      errors[`product.${index}.price`] = "Harga maksimal Rp 100.000.000.";
    }

    if (detail.length > 160) {
      errors[`product.${index}.description`] = "Keterangan maksimal 160 karakter.";
    }

    const sizes = normalizeVariantOptions(item.sizes);
    const colors = normalizeVariantOptions(item.colors);
    if (Array.isArray(item.sizes) && item.sizes.length > 0 && sizes.length === 0) {
      errors[`product.${index}.sizes`] = "Opsi size tidak valid.";
    }
    if (
      Array.isArray(item.colors) &&
      item.colors.length > 0 &&
      colors.length === 0
    ) {
      errors[`product.${index}.colors`] = "Opsi warna tidak valid.";
    }

    products.push({
      id: readId(item.id, `product-${index + 1}`, usedProductIds),
      name,
      price: Number.isFinite(price) ? price : 0,
      description: detail || undefined,
      sizes,
      colors,
    });
  });

  const rawFields = Array.isArray(record.fields) ? record.fields : [];
  if (rawFields.length > BATCH_LIMITS.fields) {
    errors.fields = `Maksimal ${BATCH_LIMITS.fields} pertanyaan custom.`;
  }

  const usedFieldIds = new Set<string>();
  const fields: BatchField[] = [];

  rawFields.slice(0, BATCH_LIMITS.fields).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      errors[`field.${index}.label`] = "Data pertanyaan tidak valid.";
      return;
    }

    const item = entry as Record<string, unknown>;
    const label = readText(item.label);
    const type = isFieldType(item.type) ? item.type : null;
    const placeholder = readText(item.placeholder);

    if (label.length < 2) {
      errors[`field.${index}.label`] = "Label pertanyaan minimal 2 karakter.";
    } else if (label.length > 80) {
      errors[`field.${index}.label`] = "Label pertanyaan maksimal 80 karakter.";
    }

    if (!type) {
      errors[`field.${index}.type`] = "Tipe pertanyaan tidak valid.";
    }

    if (placeholder.length > 120) {
      errors[`field.${index}.placeholder`] = "Placeholder maksimal 120 karakter.";
    }

    const options =
      type === "select" && Array.isArray(item.options)
        ? [
            ...new Set(
              item.options
                .map((option) => readText(option))
                .filter((option) => option.length > 0),
            ),
          ]
        : [];

    if (type === "select") {
      if (options.length < 2) {
        errors[`field.${index}.options`] = "Isi minimal dua opsi.";
      } else if (options.length > 20) {
        errors[`field.${index}.options`] = "Maksimal 20 opsi.";
      } else if (options.some((option) => option.length > 60)) {
        errors[`field.${index}.options`] = "Setiap opsi maksimal 60 karakter.";
      }
    }

    fields.push({
      id: readId(item.id, `field-${index + 1}`, usedFieldIds),
      label,
      type: type ?? "text",
      required: item.required === true,
      placeholder: placeholder || undefined,
      options,
    });
  });

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "Periksa kembali pengaturan batch.", errors };
  }

  return {
    ok: true,
    draft: {
      title,
      slug,
      description,
      deadline,
      status,
      products,
      fields,
    },
  };
}

/**
 * Memeriksa jawaban pelanggan terhadap pertanyaan batch. Label diambil dari
 * definisi batch di server, bukan dari payload klien.
 */
export function validateBatchAnswers(
  batch: OrderBatch,
  rawAnswers: BatchAnswerInput[],
): BatchAnswerValidation {
  const submitted = new Map<string, string>();

  for (const answer of rawAnswers) {
    if (!answer || typeof answer.fieldId !== "string") continue;
    submitted.set(
      answer.fieldId,
      typeof answer.value === "string" ? answer.value.trim() : "",
    );
  }

  const answers: BatchAnswer[] = [];
  const errors: Record<string, string> = {};

  for (const field of batch.fields) {
    const value = submitted.get(field.id) ?? "";

    if (!value) {
      if (field.required) {
        errors[field.id] = "Pertanyaan ini wajib diisi.";
      }
      continue;
    }

    if (field.type === "number" && !Number.isFinite(Number(value))) {
      errors[field.id] = "Isi dengan angka yang valid.";
    } else if (field.type === "date" && !isValidBatchDate(value)) {
      errors[field.id] = "Pilih tanggal yang valid.";
    } else if (
      field.type === "select" &&
      !(field.options ?? []).includes(value)
    ) {
      errors[field.id] = "Pilih salah satu opsi yang tersedia.";
    } else if (field.type === "text" && value.length > BATCH_LIMITS.text) {
      errors[field.id] = `Maksimal ${BATCH_LIMITS.text} karakter.`;
    } else if (
      field.type === "textarea" &&
      value.length > BATCH_LIMITS.textarea
    ) {
      errors[field.id] = `Maksimal ${BATCH_LIMITS.textarea} karakter.`;
    }

    answers.push({ fieldId: field.id, label: field.label, value });
  }

  return { answers, errors };
}
