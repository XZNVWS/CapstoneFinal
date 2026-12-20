"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "kriyatrack.theme.v1";

let currentTheme: Theme = "light";
let loaded = false;
const listeners = new Set<() => void>();

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "dark" || raw === "light") {
      currentTheme = raw;
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      currentTheme = "dark";
    }
  } catch {
    // Abaikan kegagalan pembacaan penyimpanan lokal.
  }
  applyTheme(currentTheme);
}

export function subscribeTheme(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getThemeSnapshot(): Theme {
  load();
  return currentTheme;
}

export function getThemeServerSnapshot(): Theme {
  return "light";
}

export function setTheme(next: Theme) {
  currentTheme = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Abaikan kegagalan penulisan penyimpanan lokal.
    }
  }
  applyTheme(next);
  for (const listener of listeners) listener();
}

export function toggleTheme() {
  setTheme(currentTheme === "dark" ? "light" : "dark");
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeServerSnapshot);
}
