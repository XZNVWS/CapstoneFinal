"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  deleteOrder as deleteOrderFromStore,
  getServerSnapshot,
  getSnapshot,
  replaceOrders,
  STORAGE_ERROR_EVENT,
  subscribe,
  upsertOrder,
} from "@/features/orders/lib/orders-store";
import {
  addDeletedOrder,
  clearDeletedOrders as clearDeletedOrdersStore,
  getDeletedOrdersServerSnapshot,
  getDeletedOrdersSnapshot,
  subscribeDeletedOrders,
  type DeletedOrderRecord,
} from "@/features/orders/lib/deleted-orders-store";
import {
  BeApiError,
  createOrderToBe,
  deleteOrderFromBe,
  fetchOrderFromBe,
  fetchOrdersFromBe,
  mapBeOrder,
  updateOrderStatusToBe,
  updateOrderToBe,
  type OrderUpdatePatch,
} from "@/features/orders/lib/api";
import {
  nextStatus,
  remainingBalance,
  orderTotal,
} from "@/features/orders/lib/orders";
import { getSessionIdentity } from "@/features/auth/lib/session";
import { tr, useLocale } from "@/shared/lib/i18n";
import type {
  CreateOrderInput,
  Order,
} from "@/shared/types";

type SimpleResult = { ok: true } | { ok: false; message: string };
type AddOrderResult = { ok: true; order: Order } | { ok: false; message: string };
type RecordDpResult = { ok: true; dp: number } | { ok: false; message: string };
type AdvanceResult =
  | { ok: true; status: Order["status"] }
  | { ok: false; message: string };

type OrdersContextValue = {
  orders: Order[];
  /** Membuat pesanan langsung di backend; lokal hanya cache setelah BE sukses. */
  addOrder: (input: CreateOrderInput) => Promise<AddOrderResult>;
  updateOrder: (id: string, patch: OrderUpdatePatch) => Promise<SimpleResult>;
  deleteOrder: (
    id: string,
    options?: { force?: boolean },
  ) => Promise<SimpleResult>;
  markPaid: (id: string) => Promise<SimpleResult>;
  recordDp: (id: string, amount: number) => Promise<RecordDpResult>;
  advanceStatus: (id: string) => Promise<AdvanceResult>;
  /** True bila penulisan localStorage gagal (kuota penuh / mode privat). */
  storageWarning: boolean;
  dismissStorageWarning: () => void;
  /** Arsip lokal pesanan yang pernah dihapus dari browser ini. */
  deletedOrders: DeletedOrderRecord[];
  clearDeletedOrders: () => void;
};

const OrdersContext = createContext<OrdersContextValue | null>(null);

const SYNC_INTERVAL_MS = 20_000;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof BeApiError ? error.message : fallback;
}

/**
 * Respons PATCH/POST backend tidak selalu menyertakan `status_logs`.
 * Ambil detail pesanan agar riwayat status di cache lokal tetap lengkap.
 */
async function withFreshHistory(order: Order): Promise<Order> {
  if (order.history.length > 0 || !order.id) return order;
  try {
    return await fetchOrderFromBe(order.id);
  } catch {
    return order;
  }
}

export function OrdersProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const orders = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const deletedOrders = useSyncExternalStore(
    subscribeDeletedOrders,
    getDeletedOrdersSnapshot,
    getDeletedOrdersServerSnapshot,
  );
  const [storageWarning, setStorageWarning] = useState(false);

  const dismissStorageWarning = useCallback(() => {
    setStorageWarning(false);
  }, []);

  useEffect(() => {
    function handleStorageError(): void {
      setStorageWarning(true);
    }

    window.addEventListener(STORAGE_ERROR_EVENT, handleStorageError);
    return () => {
      window.removeEventListener(STORAGE_ERROR_EVENT, handleStorageError);
    };
  }, []);

  // Sinkronisasi data pesanan dari backend (sumber utama).
  useEffect(() => {
    let stopped = false;
    let running = false;

    async function syncFromBackend(): Promise<void> {
      if (running) return;
      running = true;
      try {
        const remote = await fetchOrdersFromBe();
        if (!stopped) {
          // Backend sukses = daftar otoritatif; cache lokal mengikuti BE.
          replaceOrders(remote);
        }
      } catch {
        // Backend belum tersedia / belum dikonfigurasi: pakai cache lokal.
      } finally {
        running = false;
      }
    }

    void syncFromBackend();
    const timer = window.setInterval(() => {
      void syncFromBackend();
    }, SYNC_INTERVAL_MS);
    function handleFocus(): void {
      void syncFromBackend();
    }
    window.addEventListener("focus", handleFocus);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const addOrder = useCallback(
    async (input: CreateOrderInput): Promise<AddOrderResult> => {
      try {
        const created = await createOrderToBe({
          customer_name: input.customerName,
          contact: input.contact,
          product_name: input.product,
          size: input.size || "",
          color: input.color || "",
          notes: input.notes || input.variant || "",
          quantity: input.quantity,
          unit_price: input.unitPrice,
          dp_amount: input.dp,
          shipping_address: input.shippingAddress || "",
        });
        const mapped = await withFreshHistory(mapBeOrder(created));
        upsertOrder(mapped);
        return { ok: true, order: mapped };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            tr(
              locale,
              "Tidak dapat terhubung ke server. Coba lagi.",
              "Unable to connect to the server. Please try again.",
            ),
          ),
        };
      }
    },
    [locale],
  );

  const markPaid = useCallback(
    async (id: string): Promise<SimpleResult> => {
      const order = orders.find((item) => item.id === id);
      if (!order) {
        return {
          ok: false,
          message: tr(locale, "Pesanan tidak ditemukan.", "Order not found."),
        };
      }

      const remaining = remainingBalance(order);
      if (remaining <= 0) return { ok: true };

      try {
        const updated = await updateOrderStatusToBe(
          id,
          order.status,
          remaining,
          "Pelunasan dicatat dari dashboard",
        );
        upsertOrder(await withFreshHistory(updated));
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            tr(
              locale,
              "Pelunasan gagal dicatat. Periksa koneksi lalu coba lagi.",
              "Failed to record payment. Check your connection and try again.",
            ),
          ),
        };
      }
    },
    [orders, locale],
  );

  const recordDp = useCallback(
    async (id: string, amount: number): Promise<RecordDpResult> => {
      const order = orders.find((item) => item.id === id);
      if (!order) {
        return {
          ok: false,
          message: tr(locale, "Pesanan tidak ditemukan.", "Order not found."),
        };
      }

      const total = orderTotal(order);
      if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 0) {
        return {
          ok: false,
          message: tr(
            locale,
            "Nominal DP harus bilangan bulat dan tidak boleh negatif.",
            "DP amount must be a whole number and cannot be negative.",
          ),
        };
      }
      if (amount > total) {
        return {
          ok: false,
          message: tr(
            locale,
            "Nominal DP tidak boleh melebihi total harga pesanan.",
            "DP amount cannot exceed the order total.",
          ),
        };
      }

      const currentPaid = Math.min(order.dp, total);
      const delta = amount - currentPaid;
      if (delta < 0) {
        return {
          ok: false,
          message: tr(
            locale,
            "Nominal DP tidak dapat diturunkan dari pembayaran yang sudah tercatat.",
            "DP amount cannot be lower than the payment already recorded.",
          ),
        };
      }
      if (delta === 0) return { ok: true, dp: amount };

      try {
        const updated = await updateOrderStatusToBe(
          id,
          order.status,
          delta,
          "Pembayaran dicatat dari dashboard",
        );
        upsertOrder(await withFreshHistory(updated));
        return { ok: true, dp: amount };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            tr(
              locale,
              "Nominal DP gagal disimpan. Periksa koneksi lalu coba lagi.",
              "Failed to save DP amount. Check your connection and try again.",
            ),
          ),
        };
      }
    },
    [orders, locale],
  );

  const advanceStatus = useCallback(
    async (id: string): Promise<AdvanceResult> => {
      const order = orders.find((item) => item.id === id);
      if (!order) {
        return {
          ok: false,
          message: tr(locale, "Pesanan tidak ditemukan.", "Order not found."),
        };
      }

      const next = nextStatus(order.status);
      if (!next) {
        return {
          ok: false,
          message: tr(
            locale,
            "Pesanan sudah berada pada status terakhir.",
            "Order is already at the final status.",
          ),
        };
      }
      if (next === "Siap Kirim" && remainingBalance(order) > 0) {
        return {
          ok: false,
          message: tr(
            locale,
            "Status Siap Kirim terkunci. Catat pelunasan terlebih dahulu sampai sisa pembayaran Rp 0.",
            "Ready to Ship status is locked. Record the balance payment first until the remaining balance is Rp 0.",
          ),
        };
      }

      try {
        const updated = await updateOrderStatusToBe(
          id,
          next,
          0,
          `Status diperbarui ke ${next}`,
        );
        upsertOrder(await withFreshHistory(updated));
        return { ok: true, status: next };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            tr(
              locale,
              "Status gagal diperbarui. Periksa koneksi lalu coba lagi.",
              "Failed to update status. Check your connection and try again.",
            ),
          ),
        };
      }
    },
    [orders, locale],
  );

  const deleteOrder = useCallback(
    async (
      id: string,
      options?: { force?: boolean },
    ): Promise<SimpleResult> => {
      const snapshot = orders.find((order) => order.id === id);
      try {
        await deleteOrderFromBe(id, options?.force);
      } catch (error) {
        // 404 = sudah tidak ada di BE; aman dibersihkan dari lokal.
        // Error lain (jaringan / 4xx / 5xx) jangan hapus lokal, supaya
        // pesanan tidak "hidup lagi" saat sinkronisasi berikutnya.
        if (!(error instanceof BeApiError) || error.status !== 404) {
          return {
            ok: false,
            message:
              error instanceof BeApiError
                ? error.message
                : tr(
                    locale,
                    "Tidak dapat terhubung ke server. Coba lagi.",
                    "Unable to connect to the server. Please try again.",
                  ),
          };
        }
      }
      const removed = deleteOrderFromStore(id);
      if (removed && snapshot) {
        // Arsip lokal untuk jejak "pesanan ini pernah ada lalu dihapus".
        addDeletedOrder(snapshot, getSessionIdentity());
      }
      return removed
        ? { ok: true }
        : {
            ok: false,
            message: tr(locale, "Pesanan tidak ditemukan.", "Order not found."),
          };
    },
    [orders, locale],
  );

  const clearDeletedOrders = useCallback(() => {
    clearDeletedOrdersStore();
  }, []);

  const updateOrder = useCallback(
    async (id: string, patch: OrderUpdatePatch): Promise<SimpleResult> => {
      try {
        const updated = await updateOrderToBe(id, patch);
        upsertOrder(await withFreshHistory(updated));
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            tr(
              locale,
              "Tidak dapat terhubung ke server. Coba lagi.",
              "Unable to connect to the server. Please try again.",
            ),
          ),
        };
      }
    },
    [locale],
  );

  const value = useMemo(
    () => ({
      orders,
      addOrder,
      updateOrder,
      deleteOrder,
      markPaid,
      recordDp,
      advanceStatus,
      storageWarning,
      dismissStorageWarning,
      deletedOrders,
      clearDeletedOrders,
    }),
    [
      orders,
      addOrder,
      updateOrder,
      deleteOrder,
      markPaid,
      recordDp,
      advanceStatus,
      storageWarning,
      dismissStorageWarning,
      deletedOrders,
      clearDeletedOrders,
    ],
  );

  return (
    <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
  );
}

export function useOrders() {
  const locale = useLocale();
  const context = useContext(OrdersContext);
  if (!context) {
    throw new Error(
      tr(
        locale,
        "useOrders harus dipakai di dalam OrdersProvider.",
        "useOrders must be used inside OrdersProvider.",
      ),
    );
  }
  return context;
}
