export type CatalogProduct = {
  slug: string;
  name: string;
  price: number;
  tagline: string;
  detail: string;
  /** Opsi Size yang dipakai form saat tidak ada batch aktif. */
  sizes: string[];
  colors: string[];
};

/**
 * Katalog produk default untuk form publik. Harga di sini menjadi sumber saat
 * pelanggan memesan, sehingga server tidak perlu memercayai nominal dari klien.
 */
export const CATALOG_PRODUCTS = [
  {
    slug: "blouse-linen-sage",
    name: "Blouse Linen Sage",
    price: 385_000,
    tagline: "Linen premium",
    detail: "Blouse linen warna sage dengan potongan longgar dan jahitan rapi.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Sage", "Butter", "Ivory"],
  },
  {
    slug: "kemeja-cropped-butter",
    name: "Kemeja Cropped Butter",
    price: 245_000,
    tagline: "Katun lembut",
    detail: "Kemeja cropped warna butter, cocok untuk gaya kasual maupun kerja.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Butter", "Sage", "White"],
  },
  {
    slug: "tote-bag-kanvas-sulam",
    name: "Tote Bag Kanvas Sulam",
    price: 285_000,
    tagline: "Sulam tangan",
    detail: "Tote bag kanvas tebal dengan sulaman nama atau motif pilihan.",
    sizes: ["All Size"],
    colors: ["Natural", "Hitam"],
  },
  {
    slug: "set-jepit-pita-satin",
    name: "Set 3 Jepit Pita Satin",
    price: 45_000,
    tagline: "Aksesori satin",
    detail: "Tiga jepit rambut pita satin dalam satu set warna senada.",
    sizes: ["All Size"],
    colors: ["Ivory", "Rose", "Hitam"],
  },
] as const satisfies readonly CatalogProduct[];

export function findCatalogProduct(name: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((product) => product.name === name);
}
