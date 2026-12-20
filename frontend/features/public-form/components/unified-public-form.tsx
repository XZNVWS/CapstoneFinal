"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PublicOrderForm } from "@/features/public-form/components/public-order-form";
import { BatchOrderForm } from "@/features/public-form/components/batch-order-form";
import type { OrderBatch } from "@/shared/types";

type BatchListResponse =
  | { ok: true; batches: OrderBatch[] }
  | { ok: false; message: string };

/**
 * Halaman publik form pesanan.
 * - Jika tautan menyertakan ?batch=<slug|id>, tampilkan batch itu.
 * - Jika tidak, tampilkan satu batch yang statusnya sedang aktif (open).
 * - Tanpa daftar pilihan batch di layar pembeli.
 */
export function UnifiedPublicForm() {
  const searchParams = useSearchParams();
  const requestedSlug = searchParams.get("batch");
  const [batches, setBatches] = useState<OrderBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  useEffect(() => {
    let active = true;

    fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | BatchListResponse
          | null;

        if (!active) return;
        if (data && data.ok) {
          setBatches(data.batches);
        }
      })
      .catch(() => {
        // Daftar batch gagal dimuat: form umum tetap bisa dipakai.
      })
      .finally(() => {
        if (active) setLoadingBatches(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const requestedBatch = requestedSlug
    ? batches.find(
        (item) =>
          (item.slug === requestedSlug || item.id === requestedSlug) &&
          item.status !== "draft",
      ) ?? null
    : null;

  const activeBatch =
    requestedBatch ?? batches.find((item) => item.status === "open") ?? null;

  if (loadingBatches) {
    return (
      <div className="force-light min-h-screen bg-[#F4F0E8]">
        <div className="h-16 bg-forest" />
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="h-8 w-64 animate-pulse rounded-full bg-zinc-200/70" />
          <div className="mt-6 h-72 animate-pulse rounded-2xl bg-white/80" />
        </div>
      </div>
    );
  }

  if (activeBatch) {
    return <BatchOrderForm batch={activeBatch} />;
  }

  return <PublicOrderForm activeBatch={null} />;
}
