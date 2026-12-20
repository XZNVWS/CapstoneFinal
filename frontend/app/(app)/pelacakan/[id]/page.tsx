import type { Metadata } from "next";
import { OrderDetailView } from "@/features/orders/components/order-detail-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Detail Pesanan | KriyaTrack",
  description:
    "Rincian pembayaran, riwayat status, dan pembaruan progres pesanan Pre-Order chiessewby.",
};

export default async function TrackingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailView orderId={id} />;
}
