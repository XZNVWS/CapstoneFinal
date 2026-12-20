import type { Metadata } from "next";
import { HistoryListView } from "@/features/orders/components/history-list-view";

export const metadata: Metadata = {
  title: "Riwayat Pesanan | KriyaTrack",
  description:
    "Arsip pesanan Pre-Order chiessewby yang sudah selesai dan diserahkan ke pelanggan.",
};

export default function HistoryPage() {
  return <HistoryListView />;
}
