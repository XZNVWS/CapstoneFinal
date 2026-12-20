import type { Metadata } from "next";
import { DeletedHistoryView } from "@/features/orders/components/deleted-history-view";

export const metadata: Metadata = {
  title: "Riwayat Dihapus | KriyaTrack",
  description:
    "Catatan pesanan Pre-Order chiessewby yang pernah dihapus dari dashboard, lengkap dengan snapshot datanya.",
};

export default function DeletedHistoryPage() {
  return <DeletedHistoryView />;
}
