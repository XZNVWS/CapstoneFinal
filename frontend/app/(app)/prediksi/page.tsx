import type { Metadata } from "next";
import { PrediksiView } from "@/features/analytics/components/prediksi-view";

export const metadata: Metadata = {
  title: "Prediksi | KriyaTrack",
  description: "Dashboard analitik dan prediksi penjualan KriyaTrack.",
};

export default function PrediksiPage() {
  return <PrediksiView />;
}
