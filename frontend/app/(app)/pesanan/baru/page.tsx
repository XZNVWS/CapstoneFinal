import type { Metadata } from "next";
import { CreateOrderForm } from "@/features/orders/components/create-order-form";

export const metadata: Metadata = {
  title: "Input Pesanan | KriyaTrack",
  description:
    "Formulir input pesanan Pre-Order baru untuk chiessewby dengan validasi sisi klien.",
};

export default function CreateOrderPage() {
  return <CreateOrderForm />;
}
