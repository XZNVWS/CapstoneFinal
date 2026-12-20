export type ForecastPayload = {
  horizon: 3 | 6 | 9 | 12;
  what_if_pct?: number;
};

export async function runForecast(payload: ForecastPayload) {
  const res = await fetch("/api/backend/api/forecast", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ horizon: payload.horizon, what_if_pct: payload.what_if_pct ?? 0 }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.status !== "success") {
    throw new Error(json?.message || "Gagal mengambil prediksi.");
  }
  return json.data;
}

export async function analyzeForecast(payload: ForecastPayload) {
  const res = await fetch("/api/backend/api/forecast/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ horizon: payload.horizon, what_if_pct: payload.what_if_pct ?? 0 }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.status !== "success") {
    throw new Error(json?.message || "Gagal menganalisis prediksi.");
  }
  return json.data;
}

export async function getForecastHistory() {
  const res = await fetch("/api/backend/api/forecast/history", { cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.status !== "success") {
    throw new Error(json?.message || "Gagal mengambil riwayat prediksi.");
  }
  return json;
}
