import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/shared/components/app-shell";
import { AiAssistant } from "@/features/ai/components/ai-assistant";
import { OrdersProvider } from "@/features/orders/components/orders-provider";
import { isValidSession } from "@/features/auth/lib/session";

export const instant = false;

export default async function InternalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();

  if (!isValidSession(cookieStore)) {
    redirect("/login");
  }

  return (
    <OrdersProvider>
      <AppShell>{children}</AppShell>
      <AiAssistant />
    </OrdersProvider>
  );
}
