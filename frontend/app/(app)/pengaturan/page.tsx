import type { Metadata } from "next";
import { PengaturanView } from "@/features/settings/components/pengaturan-view";

export const metadata: Metadata = {
  title: "Pengaturan | KriyaTrack",
  description:
    "Profil pemilik, manajemen akun, dan konfigurasi sistem KriyaTrack chiessewby.",
};

export default function PengaturanPage() {
  return <PengaturanView />;
}
