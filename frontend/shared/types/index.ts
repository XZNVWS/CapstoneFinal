export const ORDER_STATUSES = [
  "DP",
  "Produksi",
  "Pelunasan",
  "Siap Kirim",
  "Selesai",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Status yang masih dianggap pesanan berjalan (belum masuk riwayat).
 * "Siap Kirim" tetap aktif sampai pemilik menandainya "Selesai".
 */
export const ACTIVE_STATUSES = [
  "DP",
  "Produksi",
  "Pelunasan",
  "Siap Kirim",
] as const satisfies readonly OrderStatus[];

export type ActiveStatus = (typeof ACTIVE_STATUSES)[number];

export const COMPLETED_STATUS: OrderStatus = "Selesai";

export type StatusHistoryEntry = {
  status: OrderStatus;
  at: string;
  note?: string;
};

export const BATCH_STATUSES = ["draft", "open", "closed"] as const;

export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const BATCH_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "date",
] as const;

export type BatchFieldType = (typeof BATCH_FIELD_TYPES)[number];

/** Pertanyaan tambahan yang dibuat pemilik untuk satu batch tertentu. */
export type BatchField = {
  id: string;
  label: string;
  type: BatchFieldType;
  required: boolean;
  placeholder?: string;
  /** Hanya dipakai untuk tipe `select`. */
  options: string[];
};

export type BatchProduct = {
  id: string;
  name: string;
  price: number;
  description?: string;
  /** Opsi dropdown Size. Kosong berarti produk memakai "All Size". */
  sizes?: string[];
  /** Opsi dropdown Varian Warna. */
  colors?: string[];
};

/** Satu batch Open PO dengan form, produk, dan pertanyaan customnya sendiri. */
export type OrderBatch = {
  id: string;
  slug: string;
  title: string;
  description: string;
  /** Format `YYYY-MM-DD`; string kosong berarti tanpa tenggat. */
  deadline: string;
  status: BatchStatus;
  products: BatchProduct[];
  fields: BatchField[];
  createdAt: string;
  updatedAt: string;
};

export type BatchAnswer = {
  fieldId: string;
  label: string;
  value: string;
};

/** Snapshot batch yang disimpan pada pesanan setelah pengajuan diimpor. */
export type BatchOrderInfo = {
  id: string;
  slug: string;
  title: string;
  answers: BatchAnswer[];
};

export type Order = {
  id: string;
  code: string;
  session: string;
  customerName: string;
  contact: string;
  product: string;
  /** Opsional agar data lama tanpa kolom ini tetap terbaca. */
  size?: string;
  color?: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  dp: number;
  shippingAddress: string;
  notes?: string;
  /** Hanya untuk data lama: form baru tidak lagi mengirim bukti gambar. */
  proofImage?: string;
  /** Diisi bila pesanan berasal dari form batch custom. */
  batch?: BatchOrderInfo;
  status: OrderStatus;
  createdAt: string;
  /**
   * Timestamp perubahan terakhir. Dipetakan ke kolom database `updated_at`
   * dan dipakai untuk alert umur pesanan serta kebutuhan backup.
   */
  updatedAt: string;
  history: StatusHistoryEntry[];
};

/** Satu kartu item dengan empat atribut tetap: produk, size, warna, jumlah. */
export type OrderItemValue = {
  product: string;
  size: string;
  color: string;
  quantity: string;
  unitPrice: string;
};

/** Nilai mentah form admin; angka masih berupa string agar ramah input. */
export type OrderFormValues = {
  customerName: string;
  contact: string;
  notes: string;
  items: OrderItemValue[];
};

export type OrderFormField = keyof Omit<OrderFormValues, "items">;

/** Kuncinya bisa field identitas atau `items.<index>.<field>`. */
export type OrderFormErrors = Record<string, string>;

/** Payload siap kirim ke store/database; semua angka sudah bertipe number. */
export type CreateOrderInput = {
  customerName: string;
  contact: string;
  product: string;
  size: string;
  color: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  dp: number;
  shippingAddress: string;
  notes?: string;
  batch?: BatchOrderInfo;
};

export type OrderStatusFilter = "Semua" | OrderStatus;

export type OrderSortKey =
  | "newest"
  | "oldest"
  | "value-desc"
  | "value-asc";

export type DateRangeFilter = {
  /** Nilai dari input datetime-local, contoh: 2026-12-01T08:00 */
  from: string;
  to: string;
};

export type OrderFilterState = {
  status: OrderStatusFilter;
  query: string;
  dateRange: DateRangeFilter;
  sort: OrderSortKey;
};

/** Nilai mentah form publik: identitas, catatan, dan item saja. */
export type PublicOrderFormValues = {
  customerName: string;
  contact: string;
  notes: string;
  items: OrderItemValue[];
};

export type PublicOrderFormField = keyof Omit<PublicOrderFormValues, "items">;

/** Kuncinya bisa field identitas atau `items.<index>.<field>`. */
export type PublicOrderFormErrors = Record<string, string>;

/** Payload yang dikirim pelanggan ke API form publik (satu payload per item). */
export type PublicOrderPayload = {
  customerName: string;
  contact: string;
  /** Kompatibilitas data lama: diisi dari catatan/alamat di form. */
  shippingAddress: string;
  product: string;
  size: string;
  color: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  dp: number;
  notes?: string;
  /** Diisi saat form umum memakai produk dari batch aktif. */
  batchSlug?: string;
  /** Diisi server untuk pengajuan dari form batch custom. */
  batch?: BatchOrderInfo;
};

export type SubmissionCreateSuccess = {
  ok: true;
  id: string;
  reference: string;
  backend?: "saved";
};

export type SubmissionCreateFailure = {
  ok: false;
  message: string;
  /** Kunci mengikuti nama field inti atau ID pertanyaan batch. */
  errors?: Record<string, string>;
};

export type SubmissionCreateResponse =
  | SubmissionCreateSuccess
  | SubmissionCreateFailure;
