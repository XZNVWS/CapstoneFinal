import {
  createOrderItem,
  findProductOption,
  orderItemVariant,
  validateOrderItem,
  type ProductOption,
} from "@/features/orders/lib/order-items";
import type {
  PublicOrderFormErrors,
  PublicOrderFormField,
  PublicOrderFormValues,
  PublicOrderPayload,
} from "@/shared/types";

export const PUBLIC_FORM_INITIAL: PublicOrderFormValues = {
  customerName: "",
  contact: "",
  notes: "",
  items: [createOrderItem()],
};

export const PUBLIC_FIELD_IDS: Record<PublicOrderFormField, string> = {
  customerName: "public-customer-name",
  contact: "public-contact",
  notes: "public-notes",
};

export function validatePublicOrder(
  values: PublicOrderFormValues,
  options: ProductOption[],
): PublicOrderFormErrors {
  const errors: PublicOrderFormErrors = {};

  if (values.customerName.trim().length < 2) {
    errors.customerName = "Nama minimal 2 karakter.";
  }
  if (!values.contact.trim()) {
    errors.contact = "Nomor WhatsApp atau Instagram wajib diisi.";
  }
  if (values.notes.length > 500) {
    errors.notes = "Catatan maksimal 500 karakter.";
  }

  values.items.forEach((item, index) => {
    Object.assign(
      errors,
      validateOrderItem(item, options, "items", index),
    );
  });

  return errors;
}

/**
 * Satu kartu item menjadi satu pengajuan/PO. Identitas dan catatan dipakai
 * ulang untuk setiap item. Harga tidak dikirim client: server yang menentukan.
 */
export function toPublicPayload(
  values: PublicOrderFormValues,
  item: PublicOrderFormValues["items"][number],
  options: ProductOption[],
  batchSlug?: string,
): PublicOrderPayload {
  const option = findProductOption(options, item.product);
  const notes = values.notes.trim();

  const manualPrice = Number(item.unitPrice || 0);
  return {
    customerName: values.customerName.trim(),
    contact: values.contact.trim(),
    // Alamat sudah disatukan ke catatan; kolom lama tetap terisi.
    shippingAddress: notes,
    product: option?.name ?? item.product.trim(),
    size: item.size.trim(),
    color: item.color.trim(),
    variant: orderItemVariant(item),
    quantity: Number(item.quantity),
    unitPrice: option?.price && option.price > 0 ? option.price : (manualPrice > 0 ? manualPrice : 0),
    dp: 0,
    notes: notes || undefined,
    batchSlug,
  };
}
