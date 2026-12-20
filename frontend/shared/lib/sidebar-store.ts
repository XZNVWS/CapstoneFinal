"use client";

const STORAGE_KEY = "kriyatrack.sidebar.v1";

let collapsed = false;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    collapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    collapsed = false;
  }
}

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // Preferensi tampilan bukan data kritis; abaikan bila storage gagal.
  }
}

export function subscribeSidebar(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSidebarSnapshot() {
  load();
  return collapsed;
}

export function getSidebarServerSnapshot() {
  return false;
}

export function setSidebarCollapsed(next: boolean) {
  load();
  if (collapsed === next) return;
  collapsed = next;
  persist();
  emit();
}

export function toggleSidebar() {
  load();
  collapsed = !collapsed;
  persist();
  emit();
}
