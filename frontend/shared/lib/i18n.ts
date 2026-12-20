"use client";

import { useSyncExternalStore } from "react";
import type { OrderStatus } from "@/shared/types";

export type Locale = "id" | "en";

const STORAGE_KEY = "kriyatrack.locale.v1";

let currentLocale: Locale = "id";
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "en" || raw === "id") {
      currentLocale = raw;
    }
  } catch {
    // Abaikan kegagalan pembacaan penyimpanan lokal.
  }
}

export function subscribeLocale(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLocaleSnapshot(): Locale {
  load();
  return currentLocale;
}

export function getLocaleServerSnapshot(): Locale {
  return "id";
}

export function setLocale(next: Locale) {
  currentLocale = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Abaikan kegagalan penulisan penyimpanan lokal.
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function useLocale(): Locale {
  return useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getLocaleServerSnapshot,
  );
}

/** Helper ringkas untuk teks dwibahasa tanpa mengubah logika bisnis. */
export function tr(locale: Locale, idText: string, enText: string): string {
  return locale === "en" ? enText : idText;
}

const STATUS_EN: Record<OrderStatus, string> = {
  DP: "DP",
  Produksi: "Production",
  Pelunasan: "Balance Due",
  "Siap Kirim": "Ready to Ship",
  Selesai: "Completed",
};

export function statusLabel(status: OrderStatus, locale: Locale): string {
  return locale === "en" ? STATUS_EN[status] : status;
}
