"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  buildChatContext,
  CHAT_STORAGE_KEY,
  DEFAULT_AI_MODEL,
  generateReply,
  loadMessages,
  newMessageId,
  type AiMessage,
} from "@/features/ai/lib/ai-chat";
import { useOrders } from "@/features/orders/components/orders-provider";

const emptySubscribe = () => () => {};

export type AiChatController = {
  ready: boolean;
  input: string;
  setInput: (value: string) => void;
  typing: boolean;
  messages: AiMessage[];
  send: (text: string) => void;
  reset: () => void;
  /** Nama model AI yang sedang dipakai backend (dari /api/v1/health). */
  model: string;
  aiConfigured: boolean | null;
};

async function askBackendChat(messages: AiMessage[]): Promise<string | null> {
  try {
    const payload = {
      messages: messages.slice(-20).map((m) => ({ role: m.role, text: m.text })),
    };
    const res = await fetch("/api/backend/api/v1/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.status !== "success") return null;
    const d = json.data;
    if (typeof d === "string") return d;
    return d?.reply ?? d?.text ?? d?.message ?? d?.answer ?? null;
  } catch {
    return null;
  }
}

/** Logika chat bersama untuk popup asisten dan halaman Asisten AI. */
export function useAiChat(): AiChatController {
  const { orders } = useOrders();
  const ready = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<AiMessage[]>(loadMessages);
  const [model, setModel] = useState<string>(DEFAULT_AI_MODEL);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const replyTimeout = useRef<number | null>(null);

  const context = useMemo(() => buildChatContext(orders), [orders]);

  useEffect(() => {
    let active = true;
    fetch("/api/backend/api/v1/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ai_model?: unknown; ai_configured?: unknown } | null) => {
        if (!active || !json) return;
        if (typeof json.ai_model === "string") setModel(json.ai_model);
        if (typeof json.ai_configured === "boolean") {
          setAiConfigured(json.ai_configured);
        }
      })
      .catch(() => {
        // Health gagal: badge model tetap menampilkan status netral.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Penyimpanan lokal gagal: percakapan tetap berjalan sampai refresh.
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (replyTimeout.current !== null) {
        window.clearTimeout(replyTimeout.current);
      }
    };
  }, []);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    const userMessage: AiMessage = {
      id: newMessageId(),
      role: "user",
      text: trimmed,
      at: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setTyping(true);

    void (async () => {
      const remote = await askBackendChat(nextMessages);
      const reply = remote ?? generateReply(trimmed, context);
      const assistantMessage: AiMessage = {
        id: newMessageId("-reply"),
        role: "assistant",
        text: reply,
        at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setTyping(false);
    })();
  }

  function reset() {
    if (replyTimeout.current !== null) {
      window.clearTimeout(replyTimeout.current);
      replyTimeout.current = null;
    }
    setTyping(false);
    setMessages([]);
    setInput("");
  }

  return { ready, input, setInput, typing, messages, send, reset, model, aiConfigured };
}
