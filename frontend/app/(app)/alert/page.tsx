import type { Metadata } from "next";
import { AlertCenterView } from "@/features/alerts/components/alert-center-view";

export const metadata: Metadata = {
  title: "Alert | KriyaTrack",
  description:
    "Peringatan otomatis untuk pesanan Pre-Order chiessewby yang perlu ditindaklanjuti.",
};

export default function AlertPage() {
  return <AlertCenterView />;
}
