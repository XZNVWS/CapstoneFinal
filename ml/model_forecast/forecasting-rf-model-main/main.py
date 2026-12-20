import math
import os
from datetime import date
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

# --------------------------------------------------
# Konfigurasi
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "rf_chiessewby.joblib"

# Bulan terakhir pada dataset training:
# November 2026 dengan month_index = 24.
# Bisa diubah melalui Environment Variables di Railway.
LAST_MONTH_PERIOD = os.getenv("LAST_MONTH_PERIOD", "2026-11")
LAST_MONTH_INDEX = int(os.getenv("LAST_MONTH_INDEX", "24"))

FEATURES = ["month_index", "month_sin", "month_cos"]

# --------------------------------------------------
# Memuat model
# --------------------------------------------------

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"File model tidak ditemukan: {MODEL_PATH}. "
        "Pastikan rf_chiessewby.joblib ikut di-upload."
    )

model = joblib.load(MODEL_PATH)

# Pastikan model sesuai dengan fitur yang digunakan API.
if getattr(model, "n_features_in_", None) != len(FEATURES):
    raise ValueError(
        "Jumlah fitur model tidak sesuai. "
        f"API mengharapkan {len(FEATURES)} fitur: {FEATURES}."
    )

app = FastAPI(
    title="Monthly Revenue Forecasting API",
    description=(
        "API untuk melakukan forecasting monthly revenue "
        "menggunakan model Random Forest."
    ),
    version="1.0.0",
)


# --------------------------------------------------
# Skema request
# --------------------------------------------------

class ForecastRequest(BaseModel):
    horizon: int = Field(
        default=6,
        ge=1,
        le=24,
        description="Jumlah bulan yang ingin diprediksi (1-24).",
    )


# --------------------------------------------------
# Fungsi pembantu
# --------------------------------------------------

def add_months(year: int, month: int, offset: int) -> date:
    """Menghasilkan tanggal awal bulan setelah offset bulan."""
    month_index = (year * 12 + (month - 1)) + offset
    new_year, zero_based_month = divmod(month_index, 12)
    new_month = zero_based_month + 1
    return date(new_year, new_month, 1)


def get_last_period():
    """Membaca periode terakhir dataset dari konfigurasi."""
    try:
        year, month = map(int, LAST_MONTH_PERIOD.split("-"))
        if not 1 <= month <= 12:
            raise ValueError
        return year, month
    except ValueError:
        raise RuntimeError(
            "LAST_MONTH_PERIOD harus menggunakan format YYYY-MM, "
            "contoh: 2026-11."
        )


# --------------------------------------------------
# Endpoint
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Monthly Revenue Forecasting API is running",
        "docs": "/docs",
    }


@app.get("/model-info")
def model_info():
    year, month = get_last_period()

    return {
        "model": "RandomForestRegressor",
        "n_estimators": getattr(model, "n_estimators", None),
        "max_depth": getattr(model, "max_depth", None),
        "features": FEATURES,
        "last_observed_period": f"{year:04d}-{month:02d}",
        "last_month_index": LAST_MONTH_INDEX,
        "default_forecast_horizon": 6,
        "maximum_forecast_horizon": 24,
    }


@app.post("/forecast")
def forecast(request: ForecastRequest):
    year, month = get_last_period()
    results = []

    try:
        for step in range(1, request.horizon + 1):
            # Membuat periode bulan yang akan diprediksi.
            future_date = add_months(year, month, step)

            # Month index berlanjut dari data terakhir.
            month_index = LAST_MONTH_INDEX + step

            # Feature engineering sama seperti notebook training.
            month_sin = math.sin(2 * math.pi * future_date.month / 12)
            month_cos = math.cos(2 * math.pi * future_date.month / 12)

            # Urutan fitur harus sama dengan saat training.
            X_future = pd.DataFrame(
                [[month_index, month_sin, month_cos]],
                columns=FEATURES,
            )

            prediction = float(model.predict(X_future)[0])

            results.append(
                {
                    "month_period": future_date.strftime("%Y-%m"),
                    "month_index": month_index,
                    "predicted_revenue": prediction,
                }
            )

        return {
            "model": "RandomForestRegressor",
            "forecast_horizon": request.horizon,
            "last_observed_period": f"{year:04d}-{month:02d}",
            "forecast": results,
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Gagal melakukan forecasting: {str(error)}",
        )
