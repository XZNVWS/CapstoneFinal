import type { Metadata } from "next";
import { Suspense } from "react";
import { UnifiedPublicForm } from "@/features/public-form/components/unified-public-form";

export const metadata: Metadata = {
  title: "Formulir Pesanan | chiessewby",
  description:
    "Formulir pemesanan Pre-Order chiessewby untuk pelanggan. Isi data, pilih produk katalog atau batch custom, dan lampirkan bukti pembayaran bila ada.",
};

export default function PublicFormPage() {
  return (
    <Suspense fallback={null}>
      <UnifiedPublicForm />
    </Suspense>
  );
}
