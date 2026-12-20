"""Utilitas loading, standardisasi kolom Shopee/Model-Ready, feature engineering, dan analitik KriyaTrack."""

from __future__ import annotations

import itertools
import json
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd


def detect_col(df: pd.DataFrame, candidates: List[str]) -> Optional[str]:
    """Cari nama kolom pertama yang cocok (case-insensitive)."""
    lower_map = {str(c).strip().lower(): c for c in df.columns}
    for cand in candidates:
        if cand in df.columns:
            return cand
        key = cand.strip().lower()
        if key in lower_map:
            return lower_map[key]
    return None


def _clean_currency(series: pd.Series) -> pd.Series:
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce").fillna(0.0)
    cleaned = (
        series.astype(str)
        .str.replace("Rp", "", regex=False)
        .str.replace("rp", "", regex=False)
        .str.replace(" ", "", regex=False)
        .str.replace(".", "", regex=False)
        .str.replace(",", ".", regex=False)
    )
    return pd.to_numeric(cleaned, errors="coerce").fillna(0.0)


def _clean_city(series: pd.Series) -> pd.Series:
    return (
        series.fillna("Tidak Diketahui")
        .astype(str)
        .str.strip()
        .str.replace(r"\s+", " ", regex=True)
        .str.title()
    )


def standardize_dataframe(raw: pd.DataFrame) -> pd.DataFrame:
    """Normalisasi dataframe transaksi Shopee (49 kolom) maupun Model_Ready ke skema internal seragam."""
    df = raw.copy()
    df.columns = [str(c).strip() for c in df.columns]
    df = df.drop_duplicates().reset_index(drop=True)

    # Order ID
    order_col = detect_col(df, ["order_id", "No. Pesanan", "no_pesanan", "Order ID"])
    df["order_id"] = df[order_col].astype(str) if order_col else [f"ORD-{i+1:05d}" for i in range(len(df))]

    # Buyer ID
    buyer_col = detect_col(df, ["buyer_id", "Username (Pembeli)", "username", "customer_id", "ID Pembeli"])
    df["buyer_id"] = df[buyer_col].fillna("guest").astype(str).str.strip() if buyer_col else "guest"

    # Tanggal Pesanan & Bulan
    date_col = detect_col(
        df,
        ["order_date", "Waktu Pesanan Dibuat", "Tanggal Pesanan", "created_at", "tanggal", "order_month"],
    )
    if date_col:
        parsed_date = pd.to_datetime(df[date_col], errors="coerce")
    else:
        parsed_date = pd.Series(pd.date_range("2025-01-01", periods=len(df), freq="D"), index=df.index)
    df["order_date"] = parsed_date
    df["order_month"] = df["order_date"].dt.to_period("M").astype(str)

    # Kategori
    cat_col = detect_col(df, ["category", "Kategori", "Kategori Produk", "product_category", "sub_category"])
    df["category"] = df[cat_col].fillna("Lainnya").astype(str).str.strip() if cat_col else "Produk Kriya"

    # SKU Induk & Nama Produk
    sku_col = detect_col(df, ["SKU Induk", "sku_induk", "Nomor Referensi SKU", "sku", "product_code"])
    name_col = detect_col(df, ["Nama Produk", "product_name", "nama_produk", "item_name"])
    if sku_col:
        df["SKU Induk"] = df[sku_col].fillna("SKU-LAIN").astype(str).str.strip()
    elif name_col:
        df["SKU Induk"] = df[name_col].fillna("Produk").astype(str).str.strip()
    else:
        df["SKU Induk"] = "SKU-001"
    df["product_name"] = df[name_col].fillna(df["SKU Induk"]).astype(str).str.strip() if name_col else df["SKU Induk"]

    # Kuantitas
    qty_col = detect_col(df, ["quantity", "Jumlah", "qty", "Total Produk"])
    df["quantity"] = pd.to_numeric(df[qty_col], errors="coerce").fillna(1).clip(lower=1).astype(int) if qty_col else 1

    # Gross, Diskon, Net Revenue
    gross_col = detect_col(
        df,
        ["gross_revenue", "Total Harga Produk", "Harga Awal", "subtotal", "total_gross"],
    )
    disc_col = detect_col(
        df,
        ["discount_amount", "Total Diskon", "Diskon Dari Penjual", "voucher_discount", "diskon"],
    )
    net_col = detect_col(
        df,
        ["net_product_revenue", "Total Pembayaran", "net_revenue", "total_bayar", "revenue"],
    )

    gross_val = _clean_currency(df[gross_col]) if gross_col else None
    disc_val = _clean_currency(df[disc_col]) if disc_col else pd.Series(0.0, index=df.index)
    if net_col:
        df["net_product_revenue"] = _clean_currency(df[net_col])
    elif gross_val is not None:
        df["net_product_revenue"] = (gross_val - disc_val).clip(lower=0.0)
    else:
        price_col = detect_col(df, ["unit_price", "Harga Setelah Diskon", "price"])
        unit_p = _clean_currency(df[price_col]) if price_col else pd.Series(100000.0, index=df.index)
        df["net_product_revenue"] = unit_p * df["quantity"]

    if gross_val is None:
        gross_val = df["net_product_revenue"] + disc_val
    df["gross_revenue"] = gross_val.clip(lower=df["net_product_revenue"])
    df["discount_amount"] = disc_val.clip(lower=0.0)

    # Discount Rate
    dr_col = detect_col(df, ["discount_rate", "rasio_diskon"])
    if dr_col:
        dr_vals = pd.to_numeric(df[dr_col], errors="coerce").fillna(0.0)
        if dr_vals.max() > 1.5:
            dr_vals = dr_vals / 100.0
        df["discount_rate"] = dr_vals.clip(0.0, 1.0)
    else:
        df["discount_rate"] = np.where(
            df["gross_revenue"] > 0,
            (df["discount_amount"] / df["gross_revenue"]).clip(0.0, 1.0),
            0.0,
        )

    # DP 50% (aturan PO UMKM Chiessewby)
    dp_col = detect_col(df, ["dp_amount", "dp_50", "jumlah_dp"])
    df["dp_amount"] = _clean_currency(df[dp_col]) if dp_col else (df["net_product_revenue"] * 0.5)

    # Status pesanan
    status_col = detect_col(df, ["status", "Status Pesanan", "order_status"])
    df["status"] = df[status_col].fillna("Selesai").astype(str).str.strip() if status_col else "Selesai"

    # Kota / Provinsi
    city_col = detect_col(df, ["city", "Kota/Kabupaten", "kota", "shipping_city"])
    df["city"] = _clean_city(df[city_col]) if city_col else "Bandung"

    # Lead time pengiriman
    lt_col = detect_col(df, ["order_lead_time_days", "lead_time_days", "lead_time"])
    if lt_col:
        df["order_lead_time_days"] = pd.to_numeric(df[lt_col], errors="coerce").fillna(7).clip(lower=0)
    else:
        ship_col = detect_col(df, ["shipped_date", "Waktu Pengiriman Diatur", "Waktu Pesanan Selesai", "delivered_date"])
        if ship_col:
            ship_dt = pd.to_datetime(df[ship_col], errors="coerce")
            delta_days = (ship_dt.dt.normalize() - df["order_date"].dt.normalize()).dt.days
            df["order_lead_time_days"] = delta_days.fillna(delta_days.median() if not delta_days.dropna().empty else 7).clip(lower=0)
        else:
            df["order_lead_time_days"] = 7.0

    # Open PO Session
    po_col = detect_col(df, ["open_po_session", "po_wave", "batch_po", "sesi_po"])
    if po_col:
        df["open_po_session"] = df[po_col].fillna("PO-Umum").astype(str).str.strip()
    else:
        half = np.where(df["order_date"].dt.day <= 15, "W1", "W2")
        df["open_po_session"] = "PO-" + df["order_date"].dt.strftime("%Y-%m") + "-" + half

    # Repeat buyer flag
    rb_col = detect_col(df, ["is_repeat_buyer", "repeat_buyer"])
    if rb_col:
        raw_rb = df[rb_col]
        if pd.api.types.is_bool_dtype(raw_rb):
            df["is_repeat_buyer"] = raw_rb.fillna(False)
        else:
            df["is_repeat_buyer"] = raw_rb.astype(str).str.lower().isin(["1", "true", "ya", "yes", "repeat"])
    else:
        order_counts = df.groupby("buyer_id")["order_id"].nunique()
        repeat_buyers = set(order_counts[order_counts >= 2].index)
        df["is_repeat_buyer"] = df["buyer_id"].isin(repeat_buyers)

    return df


def read_tabular_file(source: Any) -> pd.DataFrame:
    """Baca file CSV/XLSX dari path lokal atau Streamlit UploadedFile."""
    if hasattr(source, "name"):
        name = source.name.lower()
        if name.endswith(".csv"):
            return pd.read_csv(source)
        return pd.read_excel(source)
    path = Path(source)
    if path.suffix.lower() == ".csv":
        return pd.read_csv(path)
    return pd.read_excel(path)


def try_load_local_dataset() -> Tuple[Optional[pd.DataFrame], str]:
    """Cek file dataset KriyaTrack di folder data/ secara otomatis."""
    candidates = [
        Path("data/Model_Ready_Dataset_Chiessewby.xlsx"),
        Path("data/Synthetic_Raw_Dataset_Chiessewby.xlsx"),
        Path("data/Model_Ready_Dataset_Chiessewby.csv"),
        Path("data/Synthetic_Raw_Dataset_Chiessewby.csv"),
    ]
    for path in candidates:
        if path.is_file():
            try:
                raw = read_tabular_file(path)
                return standardize_dataframe(raw), f"File lokal: {path.as_posix()}"
            except Exception:
                continue

    # Fallback: gabungkan orders.json + order_items.json + products.json bila tersedia
    orders_p = Path("data/orders.json")
    items_p = Path("data/order_items.json")
    if orders_p.is_file() and items_p.is_file():
        try:
            orders = pd.DataFrame(json.loads(orders_p.read_text(encoding="utf-8")))
            items = pd.DataFrame(json.loads(items_p.read_text(encoding="utf-8")))
            merged = items.merge(orders, on="order_id", how="left", suffixes=("", "_order"))
            prod_p = Path("data/products.json")
            if prod_p.is_file() and "product_id" in merged.columns:
                prods = pd.DataFrame(json.loads(prod_p.read_text(encoding="utf-8")))
                merged = merged.merge(prods, on="product_id", how="left", suffixes=("", "_prod"))
            return standardize_dataframe(merged), "File lokal: data/*.json"
        except Exception:
            pass

    return None, ""


def try_load_local_rules() -> Optional[pd.DataFrame]:
    for path in (
        Path("data/association_rules.json"),
        Path("data/association_rules.csv"),
        Path("data/association_rules.xlsx"),
    ):
        if path.is_file():
            try:
                if path.suffix.lower() == ".json":
                    return pd.DataFrame(json.loads(path.read_text(encoding="utf-8")))
                return read_tabular_file(path)
            except Exception:
                continue
    return None


def try_load_local_forecast() -> Optional[pd.DataFrame]:
    for path in (
        Path("data/forecast_6m.csv"),
        Path("data/forecast_6m.xlsx"),
        Path("data/revenue_forecast.csv"),
        Path("data/revenue_forecast.xlsx"),
    ):
        if path.is_file():
            try:
                return read_tabular_file(path)
            except Exception:
                continue
    return None


def generate_demo_dataset(seed: int = 2026) -> pd.DataFrame:
    """Data simulasi 24 bulan bergaya Chiessewby (dipakai sementara bila folder data/ kosong)."""
    rng = np.random.default_rng(seed)
    catalog = [
        ("CSW-TOT-01", "Tote Bag Tenun Saku", "Tas & Tote", 185000),
        ("CSW-SLG-02", "Sling Bag Kanvas Bordir", "Tas & Tote", 165000),
        ("CSW-PCH-03", "Pouch Quilted Floral", "Pouch & Dompet", 78000),
        ("CSW-WLT-04", "Dompet Kartu Linen", "Pouch & Dompet", 65000),
        ("CSW-CRD-05", "Card Holder Patchwork", "Pouch & Dompet", 52000),
        ("CSW-LNY-06", "Lanyard Sulam Tangan", "Aksesoris", 45000),
        ("CSW-SCR-07", "Scrunchie Katun Organik", "Aksesoris", 28000),
        ("CSW-KEY-08", "Keychain Rajut Mini", "Aksesoris", 32000),
        ("CSW-APR-09", "Apron Jahit Linen Studio", "Home & Craft", 145000),
        ("CSW-BKP-10", "Backpack Kanvas Harian", "Tas & Tote", 245000),
    ]
    cities = ["Samarinda", "Balikpapan", "Bandung", "Jakarta Selatan", "Surabaya", "Yogyakarta", "Makassar"]
    city_probs = [0.22, 0.16, 0.18, 0.18, 0.10, 0.09, 0.07]
    statuses = ["Selesai", "Selesai", "Selesai", "Selesai", "Dalam Produksi PO", "Dikirim", "Menunggu Pelunasan"]

    start = pd.Timestamp("2025-01-01")
    end = pd.Timestamp("2026-12-15")
    n_orders = 620
    buyer_pool = [f"CUST-{i:03d}" for i in range(1, 241)]
    # Buat distribusi repeat buyer realistis
    buyer_weights = np.power(np.arange(1, len(buyer_pool) + 1), -0.55)
    buyer_weights /= buyer_weights.sum()

    rows = []
    for i in range(n_orders):
        oid = f"PO{20250000 + i}"
        day_offset = int(rng.integers(0, (end - start).days))
        odate = start + pd.Timedelta(days=day_offset)
        # Efek musiman ringan (naik di pertengahan & akhir tahun)
        buyer = str(rng.choice(buyer_pool, p=buyer_weights))
        city = str(rng.choice(cities, p=city_probs))
        status = str(rng.choice(statuses))
        half = "W1" if odate.day <= 15 else "W2"
        po_session = f"PO-{odate.strftime('%Y-%m')}-{half}"
        lead_time = int(np.clip(rng.normal(9.5, 2.8), 3, 21))

        # Pilih 1 hingga 3 item per keranjang dengan pola bundling alami
        primary_idx = int(rng.integers(0, len(catalog)))
        chosen = [primary_idx]
        if rng.random() < 0.46:
            if primary_idx in (0, 1, 9):
                chosen.append(int(rng.choice([2, 3, 5])))
            elif primary_idx in (2, 3, 4):
                chosen.append(int(rng.choice([6, 7, 4 if primary_idx != 4 else 2])))
            else:
                chosen.append(int(rng.choice([0, 2, 6])))
        if rng.random() < 0.16:
            chosen.append(int(rng.choice([6, 7, 5])))
        chosen = list(dict.fromkeys(chosen))

        for idx in chosen:
            sku, pname, cat, price = catalog[idx]
            qty = int(rng.choice([1, 1, 1, 2, 3]))
            gross = float(price * qty)
            disc_rate = float(rng.choice([0.0, 0.0, 0.05, 0.10, 0.15, 0.20]))
            disc_amt = round(gross * disc_rate, 0)
            net_rev = gross - disc_amt
            rows.append(
                {
                    "order_id": oid,
                    "buyer_id": buyer,
                    "order_date": odate,
                    "category": cat,
                    "SKU Induk": sku,
                    "product_name": pname,
                    "quantity": qty,
                    "gross_revenue": gross,
                    "discount_amount": disc_amt,
                    "discount_rate": disc_rate,
                    "net_product_revenue": net_rev,
                    "dp_amount": round(net_rev * 0.5, 0),
                    "order_lead_time_days": lead_time,
                    "open_po_session": po_session,
                    "status": status,
                    "city": city,
                }
            )

    return standardize_dataframe(pd.DataFrame(rows))


def compute_forecast_6m(
    monthly_df: pd.DataFrame,
    external_forecast: Optional[pd.DataFrame] = None,
) -> Tuple[pd.DataFrame, str]:
    """Gunakan file proyeksi 6 bulan dari AI Engineer bila tersedia, atau baseline transparan."""
    if external_forecast is not None and not external_forecast.empty:
        f = external_forecast.copy()
        m_col = detect_col(f, ["order_month", "month", "bulan", "date", "ds"])
        y_col = detect_col(f, ["forecast_revenue", "yhat", "predicted_revenue", "net_product_revenue", "prediction", "proyeksi"])
        if m_col and y_col:
            out = pd.DataFrame()
            parsed = pd.to_datetime(f[m_col], errors="coerce")
            out["order_month"] = np.where(parsed.notna(), parsed.dt.to_period("M").astype(str), f[m_col].astype(str))
            out["forecast_revenue"] = _clean_currency(f[y_col])
            lo_col = detect_col(f, ["lower", "yhat_lower", "ci_low"])
            hi_col = detect_col(f, ["upper", "yhat_upper", "ci_high"])
            out["ci_low"] = _clean_currency(f[lo_col]) if lo_col else out["forecast_revenue"] * 0.90
            out["ci_high"] = _clean_currency(f[hi_col]) if hi_col else out["forecast_revenue"] * 1.10
            return out.sort_values("order_month").head(6).reset_index(drop=True), "File Proyeksi AI Engineer"

    if monthly_df.empty:
        return pd.DataFrame(columns=["order_month", "forecast_revenue", "ci_low", "ci_high"]), "Belum ada data"

    s = monthly_df.sort_values("order_month").reset_index(drop=True)
    y = s["net_product_revenue"].astype(float).values
    last_period = pd.Period(s["order_month"].iloc[-1], freq="M")
    future_months = [str(last_period + i) for i in range(1, 7)]

    if len(y) >= 3:
        x = np.arange(len(y))
        slope, intercept = np.polyfit(x, y, 1)
        # Redam slope agar tidak terlalu agresif saat filter pendek
        slope = float(np.clip(slope, -0.06 * np.mean(y), 0.08 * np.mean(y)))
        base_vals = np.array([max(0.0, intercept + slope * (len(y) + i)) for i in range(6)])
        recent_mean = float(np.mean(y[-min(3, len(y)):]))
        preds = 0.55 * base_vals + 0.45 * recent_mean
        std_err = float(np.std(y)) * 0.55 if len(y) > 1 else recent_mean * 0.12
    else:
        preds = np.repeat(float(np.mean(y)), 6)
        std_err = float(np.mean(y)) * 0.15

    # Sedikit margin ketidakpastian melebar dari bulan +1 ke +6
    spread = std_err * np.linspace(0.65, 1.25, 6)
    out = pd.DataFrame(
        {
            "order_month": future_months,
            "forecast_revenue": np.round(preds, 0),
            "ci_low": np.round(np.maximum(0.0, preds - spread), 0),
            "ci_high": np.round(preds + spread, 0),
        }
    )
    return out, "Proyeksi Baseline (tren linear + moving average 3 bulan)"


def compute_pareto_table(df: pd.DataFrame) -> pd.DataFrame:
    """Bangun tabel analisis Pareto 80/20 dan kelas prioritas stok A/B/C per SKU Induk."""
    agg = (
        df.groupby(["SKU Induk", "product_name", "category"], as_index=False)
        .agg(
            revenue=("net_product_revenue", "sum"),
            qty=("quantity", "sum"),
            orders=("order_id", "nunique"),
            avg_discount=("discount_rate", "mean"),
        )
        .sort_values("revenue", ascending=False)
        .reset_index(drop=True)
    )
    total_rev = float(agg["revenue"].sum())
    agg["share_pct"] = (agg["revenue"] / total_rev * 100.0) if total_rev > 0 else 0.0
    agg["cum_pct"] = agg["share_pct"].cumsum()
    agg["kelas_pareto"] = np.where(
        agg["cum_pct"] <= 80.0,
        "A — Prioritas Utama",
        np.where(agg["cum_pct"] <= 95.0, "B — Menengah", "C — Ekor Panjang"),
    )
    # Pastikan minimal 1 item teratas masuk kelas A
    if len(agg) > 0 and agg.loc[0, "cum_pct"] > 80.0:
        agg.loc[0, "kelas_pareto"] = "A — Prioritas Utama"
    return agg


def _to_item_str(val: Any) -> str:
    if isinstance(val, (list, tuple, set, frozenset)):
        return ", ".join(str(v).strip() for v in val)
    return str(val).strip()


def compute_association_rules(
    df: pd.DataFrame,
    external_rules: Optional[pd.DataFrame] = None,
    min_lift: float = 1.2,
) -> pd.DataFrame:
    """Gunakan rules eksternal bila ada; jika tidak, hitung co-occurrence Support/Confidence/Lift murni dengan pandas."""
    if external_rules is not None and not external_rules.empty:
        r = external_rules.copy()
        ant_c = detect_col(r, ["antecedents", "antecedent", "item_a", "sku_a"])
        con_c = detect_col(r, ["consequents", "consequent", "item_b", "sku_b"])
        sup_c = detect_col(r, ["support", "Support"])
        cnf_c = detect_col(r, ["confidence", "Confidence"])
        lft_c = detect_col(r, ["lift", "Lift"])
        if ant_c and con_c and lft_c:
            out = pd.DataFrame(
                {
                    "antecedents": r[ant_c].apply(_to_item_str),
                    "consequents": r[con_c].apply(_to_item_str),
                    "support": pd.to_numeric(r[sup_c], errors="coerce").fillna(0.0) if sup_c else 0.0,
                    "confidence": pd.to_numeric(r[cnf_c], errors="coerce").fillna(0.0) if cnf_c else 0.0,
                    "lift": pd.to_numeric(r[lft_c], errors="coerce").fillna(0.0),
                }
            )
            return out[out["lift"] >= min_lift].sort_values("lift", ascending=False).reset_index(drop=True)

    # Hitung pasangan SKU dari setiap order_id
    baskets = (
        df.groupby("order_id")["SKU Induk"]
        .apply(lambda s: sorted(set(s.astype(str).tolist())))
        .tolist()
    )
    n_baskets = len(baskets)
    if n_baskets == 0:
        return pd.DataFrame(columns=["antecedents", "consequents", "support", "confidence", "lift"])

    item_counts: Counter[str] = Counter()
    pair_counts: Counter[Tuple[str, str]] = Counter()
    for b in baskets:
        for item in b:
            item_counts[item] += 1
        if len(b) >= 2:
            for a, c in itertools.combinations(b, 2):
                pair_counts[(a, c)] += 1
                pair_counts[(c, a)] += 1

    records = []
    for (a, c), cnt in pair_counts.items():
        if cnt < 2:
            continue
        sup_ab = cnt / n_baskets
        sup_a = item_counts[a] / n_baskets
        sup_c = item_counts[c] / n_baskets
        conf = sup_ab / sup_a if sup_a > 0 else 0.0
        lift = conf / sup_c if sup_c > 0 else 0.0
        if lift >= min_lift:
            records.append(
                {
                    "antecedents": a,
                    "consequents": c,
                    "support": round(sup_ab, 4),
                    "confidence": round(conf, 4),
                    "lift": round(lift, 3),
                }
            )

    if not records:
        return pd.DataFrame(columns=["antecedents", "consequents", "support", "confidence", "lift"])
    return pd.DataFrame(records).sort_values(["lift", "confidence"], ascending=False).reset_index(drop=True)


def compute_cart_personas(df: pd.DataFrame) -> pd.DataFrame:
    """Kelompokkan pesanan ke dalam persona keranjang belanja UMKM Chiessewby."""
    baskets = df.groupby("order_id", as_index=False).agg(
        sku_count=("SKU Induk", "nunique"),
        qty_total=("quantity", "sum"),
        order_value=("net_product_revenue", "sum"),
    )
    if baskets.empty:
        return pd.DataFrame(columns=["persona", "orders", "share_pct", "avg_value"])

    q75 = float(baskets["order_value"].quantile(0.75))

    def _label(row: pd.Series) -> str:
        if row["sku_count"] >= 2 and row["order_value"] >= q75:
            return "Bundle Enthusiast (Multi-SKU Nilai Tinggi)"
        if row["sku_count"] >= 2:
            return "Combo Seeker (Multi-SKU Reguler)"
        if row["order_value"] >= q75:
            return "Single Hero Buyer (1 SKU Premium)"
        return "Essential Single Buyer (1 SKU Reguler)"

    baskets["persona"] = baskets.apply(_label, axis=1)
    summary = (
        baskets.groupby("persona", as_index=False)
        .agg(orders=("order_id", "count"), avg_value=("order_value", "mean"))
        .sort_values("orders", ascending=False)
        .reset_index(drop=True)
    )
    total = float(summary["orders"].sum())
    summary["share_pct"] = (summary["orders"] / total * 100.0) if total > 0 else 0.0
    return summary