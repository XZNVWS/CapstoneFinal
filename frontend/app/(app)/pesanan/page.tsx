import type { Metadata } from "next";
import { OrdersListView } from "@/features/orders/components/orders-list-view";

export const metadata: Metadata = {
  title: "Pesanan PO | KriyaTrack",
  description:
    "Daftar pesanan Pre-Order chiessewby beserta filter status dan pencarian pelanggan.",
};

export default function OrdersPage() {
  return <OrdersListView />;
}
