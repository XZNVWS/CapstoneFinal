import { CATALOG_PRODUCTS } from "@/features/orders/lib/catalog";
import type { OrderBatch, OrderItemValue } from "@/shared/types";

export const ORDER_ITEM_FIELDS = [
  "product",
  "size",
  "color",
  "quantity",
  "unitPrice",
] as const;

export type OrderItemField = (typeof ORDER_ITEM_FIELDS)[number];

export const DEFAULT_SIZE = "All Size";
export const DEFAULT_COLOR = "Original";
export const MAX_ORDER_ITEMS = 10;
export const MAX_ITEM_QUANTITY = 50;

/** Satu pilihan produk yang dipakai bersama oleh ketiga form. */
export type ProductOption = {
  /** Name untuk form katalog, ID untuk form batch. */
  value: string;
  name: string;
  label: string;
  price: number;
  detail?: string;
  sizes: string[];
  colors: string[];
};

export function normalizeVariantOptions(
  value: unknown,
  limit = 20,
): string[] {
  if (!Array.isArray(value)) return [];
  const options: string[] = [];

  for (const entry of value) {
    const option = typeof entry === "string" ? entry.trim() : "";
    if (!option || option.length > 60 || options.includes(option)) continue;
    options.push(option);
    if (options.length >= limit) break;
  }

  return options;
}

export function catalogProductOptions(): ProductOption[] {
  return CATALOG_PRODUCTS.map((product) => ({
    value: product.name,
    name: product.name,
    label: product.name,
    price: product.price,
    detail: product.detail,
    sizes: product.sizes,
    colors: product.colors,
  }));
}

export function batchProductOptions(batch: OrderBatch | null): ProductOption[] {
  if (!batch) return [];
  return batch.products.map((product) => ({
    value: product.id,
    name: product.name,
    label: product.name,
    price: product.price,
    detail: product.description,
    sizes: normalizeVariantOptions(product.sizes),
    colors: normalizeVariantOptions(product.colors),
  }));
}

/**
 * Form umum/admin mengikuti batch aktif bila ada, sehingga pergantian sesi PO
 * cukup dilakukan dari pengaturan batch tanpa mengubah struktur form.
 */
export function activeProductOptions(batch: OrderBatch | null): ProductOption[] {
  const fromBatch = batchProductOptions(batch);
  return fromBatch.length > 0 ? fromBatch : catalogProductOptions();
}

export function createOrderItem(
  overrides: Partial<OrderItemValue> = {},
): OrderItemValue {
  return {
    product: "",
    size: "",
    color: "",
    quantity: "1",
    unitPrice: "",
    ...overrides,
  };
}

export function itemFieldId(
  prefix: string,
  index: number,
  field: OrderItemField,
): string {
  return `${prefix}-${index}-${field}`;
}

export function itemErrorKey(
  keyPrefix: string,
  index: number,
  field: OrderItemField,
): string {
  return `${keyPrefix}.${index}.${field}`;
}

export function findProductOption(
  options: ProductOption[],
  value: string,
): ProductOption | undefined {
  return options.find((option) => option.value === value);
}

export function sizeOptionsFor(option?: ProductOption): string[] {
  return option?.sizes.length ? option.sizes : [DEFAULT_SIZE];
}

export function colorOptionsFor(option?: ProductOption): string[] {
  return option?.colors.length ? option.colors : [DEFAULT_COLOR];
}

/** Memilih produk sekaligus mengisi default Size dan Varian Warna. */
export function selectOrderItemProduct(
  item: OrderItemValue,
  options: ProductOption[],
  value: string,
): OrderItemValue {
  const option = findProductOption(options, value);
  const sizes = option ? sizeOptionsFor(option) : [];
  const colors = option ? colorOptionsFor(option) : [];

  return {
    ...item,
    product: value,
    size: sizes.length === 1 ? sizes[0] : "",
    color: colors.length === 1 ? colors[0] : "",
  };
}

export function validateOrderItem(
  item: OrderItemValue,
  options: ProductOption[],
  keyPrefix: string,
  index: number,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const quantity = Number(item.quantity);
  const option = findProductOption(options, item.product);
  const rawPrice = item.unitPrice.trim();
  const price = Number(rawPrice);

  if (item.product.trim().length < 2) {
    errors[itemErrorKey(keyPrefix, index, "product")] = "Nama produk wajib diisi.";
  }
  if (!item.size.trim()) {
    errors[itemErrorKey(keyPrefix, index, "size")] = "Size wajib diisi.";
  } else if (item.size.trim().length > 50) {
    errors[itemErrorKey(keyPrefix, index, "size")] = "Size maksimal 50 karakter.";
  }
  if (!item.color.trim()) {
    errors[itemErrorKey(keyPrefix, index, "color")] = "Varian warna wajib diisi.";
  } else if (item.color.trim().length > 50) {
    errors[itemErrorKey(keyPrefix, index, "color")] =
      "Varian warna maksimal 50 karakter.";
  }
  if (!item.quantity.trim() || !Number.isInteger(quantity) || quantity <= 0) {
    errors[itemErrorKey(keyPrefix, index, "quantity")] =
      "Jumlah harus bilangan bulat lebih dari 0.";
  } else if (quantity > MAX_ITEM_QUANTITY) {
    errors[itemErrorKey(keyPrefix, index, "quantity")] = "Maksimal 50 pcs per item.";
  }

  if (rawPrice) {
    if (!Number.isFinite(price) || !Number.isInteger(price) || price <= 0) {
      errors[itemErrorKey(keyPrefix, index, "unitPrice")] =
        "Harga satuan harus bilangan bulat lebih dari 0.";
    }
  } else if (!option || option.price <= 0) {
    errors[itemErrorKey(keyPrefix, index, "unitPrice")] =
      "Harga satuan wajib diisi (minimal Rp1).";
  }

  return errors;
}

export function orderItemVariant(item: OrderItemValue): string {
  return [item.size.trim(), item.color.trim()].filter(Boolean).join(" · ");
}
