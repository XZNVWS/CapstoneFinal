import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardPreview } from "@/features/auth/components/DashboardPreview";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { isValidSession } from "@/features/auth/lib/session";

export const instant = false;

export const metadata: Metadata = {
  title: "Masuk | KriyaTrack",
  description:
    "Sistem manajemen data pesanan dan pelacakan Pre-Order (PO) berbasis web untuk UMKM chiessewby.",
};

export default async function LoginPage() {
  const cookieStore = await cookies();
  if (isValidSession(cookieStore)) {
    redirect("/dashboard");
  }

  return (
    <main className="grid min-h-dvh w-full grid-cols-1 bg-[#F7F3EC] transition-colors dark:bg-[#0B121A] lg:grid-cols-2">
      <LoginForm />
      <DashboardPreview />
    </main>
  );
}
