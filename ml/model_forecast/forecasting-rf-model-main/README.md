# Dokumentasi Integrasi API

## Monthly Revenue Forecasting – Random Forest

**Versi:** 1.0  
**Status:** *Deployed* dan dapat diakses  
**Platform *Deployment*:** Railway  
**Model:** `RandomForestRegressor`

---

## 1. Gambaran Umum

Layanan *machine learning* ini merupakan REST API yang digunakan untuk melakukan prediksi pendapatan bulanan (*monthly revenue*) menggunakan model Random Forest yang telah dilatih sebelumnya.

API menerima permintaan (*request*) prediksi dari aplikasi dan mengembalikan hasil prediksi (*response*) dalam format JSON.

**Base URL:**

```text
https://forecasting-rf-model-production.up.railway.app
```

**Dokumentasi Interaktif API:**

```text
https://forecasting-rf-model-production.up.railway.app/docs
```

Aplikasi *fullstack* dapat berkomunikasi dengan API ini melalui permintaan HTTP (*HTTP request*).

## 2. Informasi Model

| Komponen | Keterangan |
|---|---|
| Algoritma | Random Forest Regressor |
| Jumlah *estimator* | 300 |
| *Max depth* | 5 |
| Target prediksi | `monthly_revenue` |
| Fitur input model | `month_index`, `month_sin`, `month_cos` |
| Data terakhir | November 2026 (`2026-11`) |
| Horizon *default* | 6 bulan |
| Horizon maksimum | 24 bulan |

**Catatan:** Model sudah dilatih sebelumnya. Pengguna aplikasi tidak perlu mengirim dataset atau melakukan pelatihan ulang (*training*) untuk meminta prediksi.

## 3. Daftar Endpoint

Terdapat tiga endpoint yang tersedia:

### A. `GET /`

Digunakan untuk memeriksa apakah layanan API sedang berjalan.

**Contoh Request:**

```http
GET /
```

**Contoh Response:**

```json
{
  "message": "Monthly Revenue Forecasting API is running",
  "docs": "/docs"
}
```

### B. `GET /model-info`

Digunakan untuk mendapatkan informasi model *machine learning* dan periode data terakhir.

**Contoh Request:**

```http
GET /model-info
```

**Contoh Response:**

```json
{
  "model": "RandomForestRegressor",
  "n_estimators": 300,
  "max_depth": 5,
  "features": [
    "month_index",
    "month_sin",
    "month_cos"
  ],
  "last_observed_period": "2026-11",
  "last_month_index": 24,
  "default_forecast_horizon": 6,
  "maximum_forecast_horizon": 24
}
```

### C. `POST /forecast`

Digunakan untuk menghasilkan prediksi pendapatan beberapa bulan ke depan.

**Request:**

```http
POST /forecast
Content-Type: application/json
```

**Request Body:**

```json
{
  "horizon": 6
}
```

**Keterangan parameter:**

| Parameter | Tipe | Wajib | Default | Batas Nilai | Keterangan |
|---|---|---|---|---|---|
| `horizon` | Integer | Tidak | `6` | `1`–`24` | Jumlah bulan yang ingin diprediksi (jika tidak dikirim, menggunakan nilai *default* 6) |

**Contoh Response:**

```json
{
  "model": "RandomForestRegressor",
  "forecast_horizon": 6,
  "last_observed_period": "2026-11",
  "forecast": [
    {
      "month_period": "2026-12",
      "month_index": 25,
      "predicted_revenue": 10894535.88
    },
    {
      "month_period": "2027-01",
      "month_index": 26,
      "predicted_revenue": 10856182.94
    },
    {
      "month_period": "2027-02",
      "month_index": 27,
      "predicted_revenue": 11016630.67
    },
    {
      "month_period": "2027-03",
      "month_index": 28,
      "predicted_revenue": 11000970.67
    },
    {
      "month_period": "2027-04",
      "month_index": 29,
      "predicted_revenue": 10943734.86
    },
    {
      "month_period": "2027-05",
      "month_index": 30,
      "predicted_revenue": 10197337.22
    }
  ]
}
```

**Keterangan response:**

| Field | Keterangan |
|---|---|
| `model` | Algoritma yang digunakan |
| `forecast_horizon` | Jumlah periode prediksi |
| `last_observed_period` | Periode data aktual terakhir |
| `forecast` | Daftar hasil prediksi |
| `month_period` | Periode bulan prediksi |
| `month_index` | Urutan indeks bulan |
| `predicted_revenue` | Nilai pendapatan hasil prediksi |

**Penting:** Nilai `predicted_revenue` merupakan hasil prediksi dalam satuan yang sama dengan target `monthly_revenue` pada dataset pelatihan.

## 4. Alur Integrasi dengan Aplikasi Fullstack

Arsitektur komunikasi yang disarankan:

```text
USER
  |
  v
FRONTEND
  |
  | HTTP Request
  v
BACKEND APLIKASI
  |
  | POST /forecast
  v
MACHINE LEARNING API
(Railway - Random Forest)
  |
  | JSON Response
  v
BACKEND APLIKASI
  |
  | JSON Response
  v
FRONTEND
  |
  v
TAMPILKAN HASIL PREDIKSI
```

**Pembagian tanggung jawab:**

1. **Frontend**
   - Menyediakan halaman atau fitur prediksi pendapatan (*revenue*).
   - Menyediakan pilihan jumlah bulan prediksi.
   - Mengirim permintaan ke backend aplikasi.
   - Menampilkan hasil prediksi dalam bentuk tabel, kartu, atau grafik.

2. **Backend Aplikasi**
   - Menerima permintaan dari frontend.
   - Melakukan validasi input.
   - Mengirim permintaan HTTP ke ML API di Railway.
   - Menerima hasil prediksi dari ML API.
   - Mengirimkan hasil tersebut kembali ke frontend.

3. **Machine Learning API**
   - Memuat model Random Forest yang sudah dilatih.
   - Menghasilkan fitur kalender secara otomatis.
   - Melakukan prediksi berdasarkan horizon yang diminta.
   - Mengembalikan hasil prediksi dalam format JSON.

**Catatan arsitektur:** Backend aplikasi disarankan menjadi penghubung ke ML API agar frontend tidak perlu berkomunikasi langsung dengan layanan *machine learning*.

## 5. Contoh Integrasi pada Backend

Berikut contoh implementasi jika backend menggunakan Python:

```python
import requests

ML_API_URL = "https://forecasting-rf-model-production.up.railway.app"

def get_revenue_forecast(horizon=6):
    response = requests.post(
        f"{ML_API_URL}/forecast",
        json={"horizon": horizon},
        timeout=60
    )

    response.raise_for_status()

    return response.json()
```

Contoh penggunaan:

```python
result = get_revenue_forecast(6)

print(result["forecast"])
```

Backend kemudian dapat mengirimkan hasil tersebut ke frontend sesuai struktur response API pada aplikasi Anda.

## 6. Contoh Integrasi pada Frontend

Jika frontend ingin melakukan permintaan langsung menggunakan JavaScript untuk keperluan pengujian:

```javascript
const response = await fetch(
  "https://forecasting-rf-model-production.up.railway.app/forecast",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      horizon: 6
    })
  }
);

const result = await response.json();

console.log(result.forecast);
```

Contoh mengambil data untuk grafik:

```javascript
const labels = result.forecast.map(
  item => item.month_period
);

const values = result.forecast.map(
  item => item.predicted_revenue
);
```

`labels` dapat digunakan sebagai sumbu X dan `values` sebagai sumbu Y pada grafik (*chart*).

**Perhatian:** Permintaan langsung dari *browser* mungkin memerlukan konfigurasi CORS pada ML API. Untuk integrasi produksi, gunakan backend sebagai perantara.

## 7. Penanganan Error

Backend sebaiknya menangani kemungkinan kegagalan permintaan:

| Kondisi | Penanganan |
|---|---|
| API tidak dapat diakses | Tampilkan pesan layanan tidak tersedia |
| Permintaan melebihi batas waktu (*timeout*) | Tampilkan pesan permintaan terlalu lama |
| Horizon kurang dari 1 | Validasi input (nilai minimum `1`) |
| Horizon lebih dari 24 | Validasi input (nilai maksimum `24`) |
| Response bukan status sukses | Tangani sebagai *error* dari ML API |

**Contoh penanganan *error* pada Python:**

```python
try:
    result = get_revenue_forecast(6)

except requests.exceptions.Timeout:
    print("Request ke ML API mengalami timeout.")

except requests.exceptions.RequestException as error:
    print("Gagal menghubungi ML API:", error)
```

## 8. Hal yang Perlu Diperhatikan

- API menggunakan metode HTTP `GET` dan `POST`.
- Format pertukaran data adalah JSON.
- Endpoint prediksi tidak membutuhkan file dataset dari frontend.
- Parameter prediksi hanya berupa `horizon`.
- Periode prediksi dimulai setelah November 2026 sesuai konfigurasi saat ini.
- API menggunakan model yang sudah tersedia di server Railway.
- Satuan nilai prediksi mengikuti satuan target pada dataset pelatihan.
- Jangan mengubah nama field response tanpa menyesuaikan kode integrasi.

## 9. Informasi untuk Tim Fullstack

**Base URL untuk Integrasi:**

```text
https://forecasting-rf-model-production.up.railway.app
```

**Endpoint Utama:**

```text
POST https://forecasting-rf-model-production.up.railway.app/forecast
```

**Request Body:**

```json
{
  "horizon": 6
}
```

**Field Utama untuk Frontend:**

```text
forecast[].month_period
forecast[].predicted_revenue
```

**Dokumentasi Interaktif untuk Pengujian:**

```text
https://forecasting-rf-model-production.up.railway.app/docs
```

Tim *fullstack* dapat menggunakan informasi di atas untuk mengintegrasikan fitur prediksi pendapatan (*revenue*) ke dalam aplikasi utama.

---

## 10. Ringkasan Model, Eksperimen, dan Evaluasi

### Ringkasan Masalah & Sumber Data

- **Masalah:** Membantu perencanaan pendapatan bulanan UMKM melalui *time-series forecasting* `monthly_revenue`.
- **Dataset:** `Model_Ready_Dataset_Chiessewby (1).xlsx` (sheet `Monthly_Forecasting`, 24 periode: `2024-12` s.d. `2026-11`).
- **Pembagian Data (*Chronological Split*):** *Train* (`2024-12`–`2026-06`, 19 bulan) dan *Test* (`2026-07`–`2026-11`, 5 bulan).

### Eksperimen Fitur & *Hyperparameter Tuning*

- **Set Fitur (*Feature Set*):** `A_calendar` (`month_index`, `month_sin`, `month_cos`), `B_calendar_lags` (+ *lag* 1–3), dan `C_calendar_rolling3` (+ *rolling mean* 3 bulan).
- **Penyetelan (*Tuning*) & Validasi:** *Grid search* dengan `TimeSeriesSplit` (`n_splits=3`, `test_size=2`) dan evaluasi *recursive* untuk **SVR**, **Decision Tree**, dan **Random Forest** (dibandingkan dengan **Linear Regression**).
- **Dampak ke Model:** Konfigurasi fitur dan *tuning* menentukan stabilitas tiap keluarga model. Model akhir yang diekspor adalah `RandomForestRegressor` (`n_estimators=300`, `max_depth=5`, `A_calendar`) yang dilatih ulang pada seluruh 24 bulan data.

### Hasil Evaluasi *Hold-Out Test* (`2026-07` s.d. `2026-11`)

| Model / Baseline | MAE | RMSE | MAPE (%) |
|---|---:|---:|---:|
| Moving Average 6M | 542,744.62 | 752,364.11 | 4.99 |
| Random Forest | 786,631.89 | 973,520.89 | 7.23 |
| Linear Regression | 836,540.32 | 881,981.34 | 7.92 |
| Moving Average 3M | 838,294.65 | 949,837.29 | 7.85 |
| Decision Tree | 918,600.00 | 1,121,523.21 | 8.46 |
| SVR | 965,542.94 | 1,159,923.99 | 8.91 |
| Naive | 1,364,100.00 | 1,508,229.81 | 12.75 |
| Seasonal Naive 12M | 1,704,900.00 | 1,784,374.72 | 16.67 |

### Alasan Pemilihan Model & Keterbatasan

- `Moving Average 6M` unggul pada MAE *hold-out test*, tetapi `Random Forest` dipilih untuk *serving* karena mendukung proyeksi kalender multi-bulan ke depan dan sudah diekspor (`rf_chiessewby.joblib`, `rf_chiessewby_trees.json`).
- Metrik evaluasi sensitif karena ukuran *test set* hanya 5 bulan. Selain itu, proyek ini belum mencakup fitur LLM, RAG, atau klasifikasi sentimen.

### Menjalankan Lokal & Artefak

- Jalankan eksperimen dan pelatihan dari `Prediksi_Montly_Revenue.ipynb`.
- Simpan artefak model (`rf_chiessewby.joblib`, `rf_chiessewby_trees.json`), lalu jalankan layanan API sesuai endpoint pada dokumentasi di atas.
