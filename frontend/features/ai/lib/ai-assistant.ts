"use client";

import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function openAssistant() {
  open = true;
  emit();
}

export function closeAssistant() {
  if (open) {
    open = false;
    emit();
  }
}

export function toggleAssistant() {
  open = !open;
  emit();
}

export function subscribeAssistantOpen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAssistantOpenSnapshot() {
  return open;
}

export function getAssistantOpenServerSnapshot() {
  return false;
}

export function useAssistantOpen(): boolean {
  return useSyncExternalStore(
    subscribeAssistantOpen,
    getAssistantOpenSnapshot,
    getAssistantOpenServerSnapshot,
  );
}
