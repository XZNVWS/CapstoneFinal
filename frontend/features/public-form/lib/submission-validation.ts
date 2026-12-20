import { findCatalogProduct } from "@/features/orders/lib/catalog";
import {
  validateBatchAnswers,
  type BatchAnswerInput,
} from "@/features/batches/lib/batch";
import {
  batchProductOptions,
  colorOptionsFor,
  DEFAULT_COLOR,
  DEFAULT_SIZE,
  MAX_ITEM_QUANTITY,
  orderItemVariant,
  sizeOptionsFor,
} from "@/features/orders/lib/order-items";
import { getBatchBySlug } from "@/features/batches/server/batches";
import type {
  BatchAnswer,
  OrderBatch,
  PublicOrderPayload,
} from "@/shared/types";

type ParseSuccess = { ok: true; payload: PublicOrderPayload };

type ParseFailure = {
  ok: false;
  message: string;
  errors: Record<string, string>;
};

export type ParsePublicPayloadResult = ParseSuccess | ParseFailure;

const LIMITS = {
  customerName: 80,
  contact: 60,
  size: 50,
  color: 50,
  notes: 500,
} as const;

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function fail(
  message: string,
  errors: Record<string, string>,
): ParseFailure {
  return { ok: false, message, errors };
}

function validateCore(
  record: Record<string, unknown>,
  errors: Record<string, string>,
): void {
  const customerName = readText(record.customerName);
  const contact = readText(record.contact);
  const notes = typeof record.notes === "string" ? record.notes.trim() : "";

  if (!customerName) {
    errors.customerName = "Nama wajib diisi.";
  } else if (customerName.length < 2) {
    errors.customerName = "Nama minimal 2 karakter.";
  } else if (customerName.length > LIMITS.customerName) {
    errors.customerName = `Nama maksimal ${LIMITS.customerName} karakter.`;
  }

  if (!contact) {
    errors.contact = "Kontak wajib diisi.";
  } else if (contact.length < 5) {
    errors.contact = "Kontak minimal 5 karakter.";
  } else if (contact.length > LIMITS.contact) {
    errors.contact = `Kontak maksimal ${LIMITS.contact} karakter.`;
  }

  if (notes.length > LIMITS.notes) {
    errors.notes = `Catatan maksimal ${LIMITS.notes} karakter.`;
  }
}

function validateQuantity(
  value: unknown,
  errors: Record<string, string>,
): number {
  const quantity = Number(value);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    errors.quantity = "Kuantitas harus bilangan bulat lebih dari 0.";
  } else if (quantity > MAX_ITEM_QUANTITY) {
    errors.quantity = `Kuantitas maksimal ${MAX_ITEM_QUANTITY} pcs per item.`;
  }
  return quantity;
}

function validateVariant(
  record: Record<string, unknown>,
  errors: Record<string, string>,
): { size: string; color: string } {
  const size = readText(record.size);
  const color = readText(record.color);

  if (size.length > LIMITS.size) {
    errors.size = `Size maksimal ${LIMITS.size} karakter.`;
  }
  if (color.length > LIMITS.color) {
    errors.color = `Varian warna maksimal ${LIMITS.color} karakter.`;
  }

  return { size, color };
}

/**
 * Validasi sisi server untuk pengajuan form publik. Satu payload = satu item;
 * harga selalu diambil dari katalog atau batch aktif, bukan dari klien.
 */
export async function parsePublicPayload(
  value: unknown,
): Promise<ParsePublicPayloadResult> {
  if (!value || typeof value !== "object") {
    return fail("Data pesanan tidak valid.", {
      customerName: "Data pesanan tidak valid.",
    });
  }

  const record = value as Record<string, unknown>;
  const errors: Record<string, string> = {};
  validateCore(record, errors);

  const notes = typeof record.notes === "string" ? record.notes.trim() : "";
  const batchSlug = readText(record.batchSlug);
  const { size, color } = validateVariant(record, errors);
  const quantity = validateQuantity(record.quantity, errors);

  if (!size && !readText(record.variant)) {
    errors.size = "Size wajib diisi.";
  }
  if (!color && !readText(record.variant)) {
    errors.color = "Varian warna wajib diisi.";
  }

  let productName = readText(record.product);
  let unitPrice = 0;
  let batchInfo: PublicOrderPayload["batch"];
  const manualUnitPrice = typeof record.unitPrice === "number" && record.unitPrice > 0
    ? Math.round(record.unitPrice)
    : typeof record.unitPrice === "string" && Number(record.unitPrice) > 0
      ? Math.round(Number(record.unitPrice))
      : 0;

  if (batchSlug) {
    const batch = await getBatchBySlug(batchSlug);
    if (!batch || batch.status !== "open") {
      errors.batchSlug = "Batch tidak tersedia. Muat ulang form dan coba lagi.";
    } else {
      const requested = readText(record.product);
      const product =
        batch.products.find((item) => item.name === requested) ??
        batch.products.find((item) => item.id === requested);
      if (product) {
        productName = product.name;
        unitPrice = product.price;
      } else if (!productName) {
        errors.product = "Nama produk wajib diisi.";
      } else if (productName.length < 2) {
        errors.product = "Nama produk minimal 2 karakter.";
      } else {
        // Produk custom/free-text: pakai harga manual bila ada.
        unitPrice = manualUnitPrice;
      }
      batchInfo = {
        id: batch.id,
        slug: batch.slug,
        title: batch.title,
        answers: [],
      };
    }
  } else {
    const product = findCatalogProduct(readText(record.product));
    if (product) {
      productName = product.name;
      unitPrice = product.price;
    } else if (!productName) {
      errors.product = "Nama produk wajib diisi.";
    } else if (productName.length < 2) {
      errors.product = "Nama produk minimal 2 karakter.";
    } else {
      // Produk custom/free-text: pakai harga manual yang dikirim pelanggan.
      unitPrice = manualUnitPrice;
    }
  }

  if (!errors.unitPrice && unitPrice <= 0) {
    errors.unitPrice = "Harga satuan wajib diisi (minimal Rp1).";
  }

  if (Object.keys(errors).length > 0) {
    return fail("Periksa kembali data pesanan.", errors);
  }

  const resolvedSize = size || DEFAULT_SIZE;
  const resolvedColor = color || DEFAULT_COLOR;

  return {
    ok: true,
    payload: {
      customerName: readText(record.customerName),
      contact: readText(record.contact),
      // Alamat disatukan ke catatan; kolom lama tetap terisi agar data lama
      // dan tampilan dashboard tidak berubah.
      shippingAddress: notes,
      product: productName,
      size: resolvedSize,
      color: resolvedColor,
      variant:
        size && color
          ? orderItemVariant({
              product: productName,
              size,
              color,
              quantity: String(quantity),
              unitPrice: String(unitPrice),
            })
          : readText(record.variant),
      quantity,
      unitPrice,
      dp: 0,
      notes: notes || undefined,
      batchSlug: batchSlug || undefined,
      batch: batchInfo,
    },
  };
}

export type BatchSubmissionInput = {
  batchSlug: string;
  customerName: string;
  contact: string;
  productId: string;
  size: string;
  color: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  notes: string;
  answers: BatchAnswerInput[];
};

export type ParseBatchSubmissionResult =
  | { ok: true; input: BatchSubmissionInput }
  | ParseFailure;

export type BatchResolution =
  | { ok: true; payload: PublicOrderPayload }
  | {
      ok: false;
      status: 404 | 409 | 422;
      message: string;
      errors?: Record<string, string>;
    };

/**
 * Membedakan payload form batch dari form katalog yang memakai produk batch.
 * Form katalog hanya mengirim `batchSlug`; form batch selalu mengirim
 * `productId` dan array `answers`.
 */
export function isBatchSubmissionBody(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.batchSlug === "string" &&
    (typeof record.productId === "string" || Array.isArray(record.answers))
  );
}

/**
 * Validasi dasar pengajuan form batch. Kecocokan produk dan pertanyaan tetap
 * diperiksa terhadap definisi batch di server (lihat `resolveBatchSubmission`).
 */
export function parseBatchSubmission(
  value: unknown,
): ParseBatchSubmissionResult {
  if (!value || typeof value !== "object") {
    return fail("Data pesanan tidak valid.", {
      customerName: "Data pesanan tidak valid.",
    });
  }

  const record = value as Record<string, unknown>;
  const errors: Record<string, string> = {};
  validateCore(record, errors);

  const batchSlug = readText(record.batchSlug);
  const productId = readText(record.productId);
  const { size, color } = validateVariant(record, errors);
  const quantity = validateQuantity(record.quantity, errors);

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(batchSlug)) {
    errors.batchSlug = "Batch tidak dikenali.";
  }
  if (!productId) {
    errors.productId = "Pilih produk dari daftar batch.";
  } else if (productId.length > 64) {
    errors.productId = "Produk tidak dikenali.";
  }
  if (!size && !readText(record.variant)) {
    errors.size = "Size wajib diisi.";
  }
  if (!color && !readText(record.variant)) {
    errors.color = "Varian warna wajib diisi.";
  }

  const rawAnswers = Array.isArray(record.answers) ? record.answers : [];
  const answers: BatchAnswerInput[] = [];

  for (const entry of rawAnswers.slice(0, 40)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const fieldId = readText(item.fieldId);
    if (!fieldId) continue;
    answers.push({
      fieldId,
      value: typeof item.value === "string" ? item.value.trim() : "",
    });
  }

  if (Object.keys(errors).length > 0) {
    return fail("Periksa kembali data pesanan.", errors);
  }

  const unitPriceRaw = record.unitPrice;
  const unitPrice = typeof unitPriceRaw === "number" && Number.isFinite(unitPriceRaw) && unitPriceRaw > 0
    ? Math.round(unitPriceRaw)
    : typeof unitPriceRaw === "string" && unitPriceRaw.trim() !== "" && Number(unitPriceRaw) > 0
      ? Math.round(Number(unitPriceRaw))
      : 0;

  return {
    ok: true,
    input: {
      batchSlug,
      customerName: readText(record.customerName),
      contact: readText(record.contact),
      productId,
      size,
      color,
      variant: readText(record.variant),
      quantity,
      unitPrice,
      notes: typeof record.notes === "string" ? record.notes.trim() : "",
      answers,
    },
  };
}

/** Memastikan produk & jawaban cocok dengan definisi batch yang tersimpan. */
export function resolveBatchSubmission(
  batch: OrderBatch | null,
  input: BatchSubmissionInput,
): BatchResolution {
  if (!batch) {
    return {
      ok: false,
      status: 404,
      message: "Form batch tidak ditemukan. Minta tautan terbaru ke pemilik.",
    };
  }

  if (batch.status !== "open") {
    return {
      ok: false,
      status: 409,
      message:
        "Form batch ini sudah ditutup. Hubungi pemilik untuk info batch berikutnya.",
    };
  }

  const product = batch.products.find((item) => item.id === input.productId) ||
    batch.products.find((item) => item.name === input.productId);

  const option = product
    ? batchProductOptions(batch).find((item) => item.value === product.id)
    : undefined;
  const size = input.size || sizeOptionsFor(option)[0] || DEFAULT_SIZE;
  const color = input.color || colorOptionsFor(option)[0] || DEFAULT_COLOR;
  const errors: Record<string, string> = {};

  const productName = product?.name ?? input.productId.trim();
  if (!productName) {
    errors.productId = "Nama produk wajib diisi.";
  }
  if (!size.trim()) errors.size = "Size wajib diisi.";
  if (!color.trim()) errors.color = "Varian warna wajib diisi.";

  const { answers, errors: answerErrors } = validateBatchAnswers(
    batch,
    input.answers,
  );
  Object.assign(errors, answerErrors);

  const resolvedUnitPrice =
    product?.price && product.price > 0
      ? product.price
      : input.unitPrice > 0
        ? input.unitPrice
        : 0;
  if (resolvedUnitPrice <= 0) {
    errors.unitPrice = "Harga satuan wajib diisi (minimal Rp1).";
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      status: 422,
      message: "Periksa spesifikasi dan pertanyaan batch.",
      errors,
    };
  }

  return {
    ok: true,
    payload: {
      customerName: input.customerName,
      contact: input.contact,
      shippingAddress: input.notes,
      product: productName,
      size,
      color,
      variant: orderItemVariant({
        product: productName,
        size,
        color,
        quantity: String(input.quantity),
        unitPrice: String(resolvedUnitPrice),
      }),
      quantity: input.quantity,
      // Harga dari batch bila ada; fallback ke input manual (untuk workaround/TBD).
      unitPrice: resolvedUnitPrice,
      dp: 0,
      notes: mergeBatchAnswersIntoNotes(input.notes, answers),
      batch: {
        id: batch.id,
        slug: batch.slug,
        title: batch.title,
        answers,
      },
    },
  };
}

/**
 * Bucket order backend belum punya kolom batch/jawaban, jadi jawaban form batch
 * ikut disimpan di `notes` (batas 500 karakter) agar tidak hilang.
 */
function mergeBatchAnswersIntoNotes(
  notes: string,
  answers: BatchAnswer[],
): string | undefined {
  if (answers.length === 0) return notes || undefined;
  const lines = answers.map(
    (answer) => `${answer.label}: ${answer.value.trim()}`,
  );
  const combined = [notes.trim(), `Jawaban batch: ${lines.join("; ")}`]
    .filter(Boolean)
    .join("\n");
  return combined.slice(0, LIMITS.notes).trim() || undefined;
}
