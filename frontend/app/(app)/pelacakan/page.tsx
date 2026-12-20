import type { Metadata } from "next";
import { TrackingListView } from "@/features/orders/components/tracking-list-view";

export const metadata: Metadata = {
  title: "Pelacakan Status | KriyaTrack",
  description:
    "Perbarui status Pre-Order chiessewby dan pantau sisa pelunasan setiap pesanan.",
};

export default function TrackingPage() {
  return <TrackingListView />;
}
