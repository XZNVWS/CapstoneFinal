# KriyaTrack — Sistem Rekomendasi Produk untuk UMKM Handmade Chiessewby

**Capstone Asah · Tim A26-CS288**

| | |
|---|---|
| **Nama** | Farrel Ardan Awaly |
| **Peran** | Next-Gen AI Engineer |
| **Kode Student** | ae528b6y0578 |
| **API (Swagger UI)** | https://kriyatrack-a26cs288.azurewebsites.net/docs |

> ⚠️ **Disclaimer data:** seluruh data (pembeli, transaksi, harga, skor interaksi) adalah **data sintetis hasil simulasi** dari tim Data Science, **bukan transaksi asli Chiessewby**. Semua angka di README ini berlaku untuk data sintetis tersebut dan harus diuji ulang setelah data asli tersedia. Pipeline dibuat agar dapat dijalankan ulang tanpa perubahan kode.

---

## Daftar Isi

1. [Permasalahan yang Diselesaikan](#1-permasalahan-yang-diselesaikan)
2. [Sumber Data, Dataset, dan Library](#2-sumber-data-dataset-dan-library)
3. [Perbandingan Model dan Pemilihan Model Terbaik](#3-perbandingan-model-dan-pemilihan-model-terbaik)
4. [Deployment dan Endpoint](#4-deployment-dan-endpoint)
5. [Side Quest: Keseimbangan Data](#5-side-quest-keseimbangan-data)
6. [Side Quest: Peningkatan Kinerja Model](#6-side-quest-peningkatan-kinerja-model)
7. [Side Quest: Pengujian pada Data Uji](#7-side-quest-pengujian-pada-data-uji)
8. [Side Quest: Model Tambahan](#8-side-quest-model-tambahan)
9. [Struktur Proyek dan Artefak](#9-struktur-proyek-dan-artefak)
10. [Keterbatasan dan Tindak Lanjut](#10-keterbatasan-dan-tindak-lanjut)
11. [Model AI](#11-model-ai)

---

## 1. Permasalahan yang Diselesaikan

Chiessewby adalah UMKM yang menjual produk handmade (tote bag, pouch, keychain, phone strap, scrunchie, crochet flower, mini wallet, gift set) lewat website. Toko online ini membutuhkan dua fitur rekomendasi agar pembeli menemukan produk yang relevan dan nilai keranjang belanja meningkat:

| Fitur UI | Pertanyaan yang dijawab | Pendekatan |
|---|---|---|
| **"Sering Dibeli Bersamaan"** (*Frequently Bought Together*, FBT) | Jika pembeli melihat/membeli produk X, produk apa yang paling sering dibeli bersama X? | Association rules (FP-Growth / Apriori) + fallback popularitas |
| **"Rekomendasi Untukmu"** | Produk apa yang sebaiknya ditampilkan kepada user tertentu? | Perbandingan 11 model (popularity, CF, matrix factorization, hybrid, dll.) |

Masalah teknis yang menjadi fokus:

- Hanya **8 produk induk** (25 varian) dan rata-rata **2,31 order/user**, sehingga data sangat padat-kecil dan tidak cocok untuk model yang rumit.
- Aturan asosiasi bawaan handoff (hanya `VALID_RULE`: lift > 1,2 dan support ≥ 1,5%) hanya menyisakan **6 pasangan**, sehingga banyak slot rekomendasi kosong dan produk terlaris (Keychain) tidak mendapat rekomendasi sama sekali. Model ini dievaluasi dan diperbaiki (lihat bagian 3 dan 6).
- Hasil harus dapat dipakai oleh developer website: tersedia dalam bentuk **JSON/SQL precomputed** sekaligus **model tersimpan** dan **API** yang sudah di-deploy.

---

## 2. Sumber Data, Dataset, dan Library

### 2.1 Dataset

| Sumber | Keterangan |
|---|---|
| `users.json` | 1.037 pembeli (sintetis) — tim Data Science |
| `products.json` | 25 varian (`ref_sku`) dari 8 produk induk (`sku_induk`) — tim Data Science |
| `orders.json` | 2.400 order, periode 2024-12-04 s.d. 2026-11-24 (sintetis) — tim Data Science |
| `order_items.json` | 4.200 baris item order — tim Data Science |
| `association_rules.json` | 28 pasangan benchmark (support, confidence, lift, label `VALID_RULE`) — tim Data Science; dipakai untuk validasi hasil hitung ulang |
| `seed_kriyatack_recommendations.sql` | Seed tabel users, products, orders, order_items, association_rules — tim Data Science |
| `Data_Recomendation.xlsx` | Stub matriks user–item dan split evaluasi dari handoff, dipakai hanya untuk validasi silang. Pemeriksaan pada run notebook 19 Des 2026 menemukan: split tim (1.260 baris holdout, 715 user) cocok dengan `eval_split` Excel; jumlah user unik di `Order_Items_Stage1` adalah 1.037, bukan 1.204 seperti di sheet Assumptions; kolom `purchase_order_count` pada stub sama dengan jumlah order seluruh periode di 100% baris (bocor ke holdout), sehingga stub tidak dipakai sebagai fitur |

Tidak ada API data publik, dataset publik, maupun data pribadi yang digunakan.

### 2.2 Library dan Tools (sesuai notebook dan `requirements.txt`)

Versi pada tabel adalah versi yang tercatat di output notebook dan `model_card.json`. `requirements.txt` proyek hanya menetapkan batas minimum: numpy ≥ 2.0, pandas ≥ 2.2, scipy ≥ 1.11, scikit-learn ≥ 1.4, mlxtend ≥ 0.23, joblib ≥ 1.3, matplotlib ≥ 3.8, seaborn ≥ 0.13, serta jupyter, nbformat, pytest, fastapi, dan uvicorn.

| Library / Tool | Versi | Kegunaan |
|---|---|---|
| Python | 3.13 | Bahasa pemrograman |
| pandas | 2.2.3 | Manipulasi data |
| numpy | 2.4.6 | Komputasi numerik, implementasi ALS sendiri (fold-in user baru) |
| scikit-learn | 1.6.1 | `ParameterGrid`, TruncatedSVD (SVD), TF-IDF (content-based), similarity |
| mlxtend | 0.23.4 | FP-Growth, Apriori, association rules |
| scipy | — | Uji χ², korelasi Spearman |
| matplotlib, seaborn | — | Visualisasi EDA dan hasil |
| openpyxl | — | Membaca file Excel |
| pytest | — | Pengujian otomatis (`test_recsys.py`) |
| joblib | — | Menyimpan bundle model (`recommender_bundle.joblib`) |
| sqlite3 (bawaan Python) | — | Validasi skrip SQL seed |
| FastAPI, uvicorn | tidak dipatok | Layanan API rekomendasi |
| gunicorn | — | Server produksi di Azure (startup command) |
| Azure CLI / Azure App Service | — | Deployment (`PYTHON:3.12`, tier B1) |
| Google Colab / Google Drive | — | Lingkungan menjalankan notebook |

Kode model berada di `recsys.py` (dipakai bersama oleh notebook dan backend), dan notebook utama adalah `KriyaTrack_Recommender_System.ipynb`.

---

## 3. Perbandingan Model dan Pemilihan Model Terbaik

### 3.1 Protokol evaluasi (sama untuk semua model)

- **Split anti-leakage, per-user *leave-last-out*:** order terakhir user (dengan ≥ 2 order) menjadi *test*; sisanya *train*. Tuning memakai leave-last-out lagi di dalam train (test tidak disentuh saat tuning). Hasil: 715 user dan 1.260 baris item test, cocok dengan split Excel handoff.
- **FBT:** split temporal global 60% / 20% / 20% (train / validasi / test); tiap item pada order test berisi ≥ 2 item dijadikan *seed*, item lain di keranjang dianggap relevan (*basket completion*), total **649 seed**.
- **Metrik @K=3:** Precision, Recall, HitRate, NDCG, MAP, Coverage. **Seleksi model memakai NDCG@3** (sensitif urutan).
- **Interval kepercayaan:** bootstrap 95%; perbandingan antar model memakai *paired bootstrap*.
- **Baseline wajib:** `Random` dan `Popularity`, karena dengan hanya 8 produk, rekomendasi acak pun sudah sering "kena".
- Untuk rekomendasi per user ada dua mode: `discovery` (hanya item yang belum pernah dibeli) dan `repeat_ok` (boleh membeli ulang).

### 3.2 Bagian A — FBT: 10 strategi pada data uji (K=3)

| Strategi | Precision | Recall | HitRate | NDCG | MAP | rata-rata slot terisi |
|---|---|---|---|---|---|---|
| confidence_all | 0,374 | 0,773 | 0,867 | 0,662 | 0,605 | 3,0 |
| cooc_count | 0,374 | 0,773 | 0,867 | 0,662 | 0,605 | 3,0 |
| conf_valid+pop | 0,370 | 0,769 | 0,834 | 0,656 | 0,600 | 3,0 |
| cosine | 0,374 | 0,773 | 0,864 | 0,648 | 0,588 | 3,0 |
| lift_valid+pop | 0,370 | 0,769 | 0,834 | 0,647 | 0,589 | 3,0 |
| **TERPILIH: lift_valid+pop (min_lift=0,0)** | 0,370 | 0,763 | 0,852 | 0,638 | 0,574 | 3,0 |
| lift_all | 0,370 | 0,761 | 0,851 | 0,636 | 0,573 | 3,0 |
| lift_valid *(spesifikasi README handoff apa adanya)* | 0,240 | 0,510 | 0,619 | 0,483 | 0,443 | **1,6** |
| popularity | 0,266 | 0,546 | 0,647 | 0,455 | 0,401 | 3,0 |
| random | 0,203 | 0,421 | 0,556 | 0,333 | 0,272 | 3,0 |

Uji signifikansi konfigurasi terpilih (selisih, CI95):

| Terpilih vs | HitRate | NDCG |
|---|---|---|
| lift_valid (spek README) | +0,233 [0,200; 0,268] | +0,155 [0,139; 0,171] |
| popularity | +0,205 [0,154; 0,253] | +0,182 [0,137; 0,225] |
| lift_valid+pop | +0,018 [−0,011; 0,049] (tidak signifikan) | −0,009 [−0,027; 0,008] (tidak signifikan) |
| cooc_count | −0,015 [−0,043; 0,012] (tidak signifikan) | −0,025 [−0,049; −0,001] (selisih kecil) |

**FP-Growth vs Apriori:** keduanya menghasilkan 28 *frequent itemset* yang **identik** (support sama persis; 8 itemset panjang 1, 15 panjang 2, 5 panjang 3 pada min_support 1,5%). Pada 8 produk, Apriori bahkan lebih cepat (≈ 7 ms vs ≈ 192 ms per run), tetapi FP-Growth dipakai sebagai default karena skalanya lebih baik jika katalog membesar.

**Validasi terhadap benchmark:** 28 dari 28 pasangan cocok dengan `association_rules.json` (selisih lift maksimum 0,00005; label `VALID_RULE` konsisten). Aturan juga stabil antar waktu: korelasi Spearman lift paruh-1 vs paruh-2 = **0,937**, Jaccard himpunan aturan valid = 6/7 = 0,86.

**Alasan pemilihan model FBT terbaik:**
1. Aturan asosiasi dari keranjang jauh mengungguli Popularity dan Random (selisih signifikan), karena data memang punya struktur *co-purchase*.
2. Perbaikan terbesar berasal dari **fallback produk terlaris** yang mengisi slot kosong (HitRate 0,619 → 0,834 pada ambang lift 1,2). Spesifikasi README apa adanya justru lebih buruk dari Popularity.
3. Konfigurasi (urut `lift` DESC, tanpa ambang lift, support ≥ 1,5%, + fallback) dipilih berdasarkan **NDCG@3 pada validasi**, bukan pada test, untuk menghindari *selection on test*.
4. Catatan jujur: beberapa strategi sederhana (`confidence_all`, `cooc_count`) memperoleh NDCG test sedikit lebih tinggi. Selisih HitRate tidak signifikan, sedangkan selisih NDCG-nya kecil (CI95 hampir menyentuh 0). Konfigurasi yang dipilih lewat validasi tetap dipakai agar seleksi konsisten dan dapat diulang otomatis.

### 3.3 Bagian B — Rekomendasi per user: 11 model pada data uji (K=3)

**Mode `discovery`** (n = 528 user)

| Model | Precision | Recall | HitRate | NDCG | MAP |
|---|---|---|---|---|---|
| SVD (MF) | 0,342 | 0,730 | 0,797 | 0,602 | 0,541 |
| Trending Popularity | 0,340 | 0,723 | 0,797 | 0,600 | 0,539 |
| **Popularity** | 0,340 | 0,723 | 0,797 | 0,597 | 0,534 |
| History (repeat) | 0,340 | 0,723 | 0,797 | 0,597 | 0,534 |
| User-KNN CF | 0,332 | 0,710 | 0,792 | 0,579 | 0,513 |
| Hybrid | 0,323 | 0,699 | 0,778 | 0,562 | 0,496 |
| ALS (implicit MF) | 0,322 | 0,698 | 0,769 | 0,560 | 0,495 |
| Item-KNN CF | 0,309 | 0,669 | 0,759 | 0,542 | 0,477 |
| Association Rules | 0,302 | 0,657 | 0,759 | 0,515 | 0,443 |
| Content-Based | 0,276 | 0,570 | 0,695 | 0,462 | 0,395 |
| Random | 0,282 | 0,586 | 0,697 | 0,452 | 0,378 |

**Mode `repeat_ok`** (n = 715 user)

| Model | Precision | Recall | HitRate | NDCG | MAP |
|---|---|---|---|---|---|
| History (repeat) | 0,275 | 0,486 | 0,652 | 0,425 | 0,363 |
| **Popularity** | 0,285 | 0,506 | 0,642 | 0,424 | 0,364 |
| Trending Popularity | 0,285 | 0,506 | 0,642 | 0,421 | 0,359 |
| Hybrid | 0,284 | 0,498 | 0,662 | 0,421 | 0,354 |
| SVD (MF) | 0,283 | 0,486 | 0,624 | 0,407 | 0,348 |
| Content-Based | 0,258 | 0,451 | 0,622 | 0,402 | 0,342 |
| User-KNN CF | 0,263 | 0,455 | 0,606 | 0,398 | 0,342 |
| ALS (implicit MF) | 0,253 | 0,448 | 0,589 | 0,374 | 0,314 |
| Item-KNN CF | 0,252 | 0,425 | 0,604 | 0,361 | 0,295 |
| Association Rules | 0,236 | 0,415 | 0,587 | 0,340 | 0,275 |
| Random | 0,220 | 0,373 | 0,561 | 0,300 | 0,233 |

**Uji signifikansi vs Popularity (selisih NDCG@3 per user, CI95 bootstrap):**

| Model | `discovery` | `repeat_ok` |
|---|---|---|
| SVD (MF) | +0,006 [−0,008; 0,020] setara | −0,016 [−0,047; 0,011] setara |
| Trending Popularity | +0,003 [−0,008; 0,015] setara | −0,002 [−0,016; 0,011] setara |
| User-KNN CF | −0,018 [−0,035; −0,000] **lebih buruk** | −0,025 [−0,060; 0,006] setara |
| Hybrid | −0,034 [−0,055; −0,014] **lebih buruk** | −0,003 [−0,031; 0,024] setara |
| ALS | −0,037 [−0,064; −0,010] **lebih buruk** | −0,050 [−0,076; −0,025] **lebih buruk** |
| Item-KNN CF | −0,055 [−0,082; −0,026] **lebih buruk** | −0,062 [−0,094; −0,033] **lebih buruk** |
| Association Rules | −0,081 [−0,114; −0,051] **lebih buruk** | −0,083 [−0,116; −0,054] **lebih buruk** |
| Content-Based | −0,134 [−0,174; −0,093] **lebih buruk** | −0,022 [−0,059; 0,013] setara |

**Aturan seleksi model final (ditetapkan sebelum melihat keputusan akhir):**
1. Kandidat = model personalisasi dengan NDCG@3 validasi tertinggi.
2. Kandidat dipakai hanya jika CI95 selisih NDCG vs Popularity pada test **seluruhnya > 0**.
3. Jika tidak, dipakai **Popularity**.

Hasil: kandidat `discovery` = Hybrid (Δ = −0,034, CI95 [−0,055; −0,014]); kandidat `repeat_ok` = SVD (Δ = −0,016, CI95 [−0,047; +0,011]). Tidak ada yang terbukti lebih baik, sehingga **model final per user = Popularity** untuk kedua mode.

**Alasan:** uji di EDA menunjukkan data sintetis tidak punya selera konsisten per user. P(persona sama dengan order sebelumnya) = 0,266 vs kebetulan 0,260 (p χ² = 0,842), dan item order terakhir yang pernah dibeli user = 0,386 vs harapan independen 0,387. Tanpa sinyal preferensi per-user, model personalisasi tidak punya sesuatu untuk dipelajari. Pada mode `discovery`, rekomendasi tetap berbeda antar user karena item yang sudah dibeli dikeluarkan. Jika data asli punya selera yang konsisten, aturan seleksi otomatis akan memilih model personalisasi.

Deep learning (TensorFlow/NCF) **tidak dipakai**: ≈ 2,3 order/user dan 8 item membuat model rawan overfit dan sulit dipertanggungjawabkan.

---

## 4. Deployment dan Endpoint

### 4.1 Arsitektur

```
Notebook (training, evaluasi) ──► artifacts/ (JSON, SQL, joblib)
                                        │
                         ┌──────────────┴──────────────┐
                         ▼                             ▼
     recommender_bundle.joblib ──► FastAPI       Seed SQL ke database
                                        │
                                        ▼
                         Azure App Service ──► website (Fullstack)
```

- API dibuat dengan **FastAPI** dan di-deploy ke **Azure App Service** (region `southeastasia`, tier B1) memakai **Azure CLI**. Server dijalankan dengan `gunicorn` + `uvicorn.workers.UvicornWorker`.
- API membungkus model hasil notebook (`recommender_bundle.joblib`) lewat `RecommenderService`. Karena itu `recsys.py` **wajib ikut ter-deploy**; tanpanya joblib gagal dimuat (`ModuleNotFoundError`).
- Base URL: `https://kriyatrack-a26cs288.azurewebsites.net`
- Dokumentasi interaktif (Swagger UI): `https://kriyatrack-a26cs288.azurewebsites.net/docs`
- Panduan lengkap deploy, pengujian Postman, dan pemecahan masalah ada di `PANDUAN_DEPLOY_API_KRIYATRACK.md`.

Isi folder deploy (`deploy.zip`):

```
kriyatrack-deploy/
├── app/
│   ├── __init__.py
│   └── main.py                      # kode API (FastAPI)
├── artifacts/
│   ├── recommender_bundle.joblib    # model hasil notebook
│   └── model_card.json              # metadata dan metrik model
├── recsys.py                        # wajib ikut: dipakai joblib
├── requirements.txt                 # library untuk server
└── .deployment
```

Notebook, `test_recsys.py`, folder `data/`, file SQL, dan dokumentasi tidak ikut di-deploy.

### 4.2 Endpoint

| Method | Route | Keterangan |
|---|---|---|
| GET | `/` | Info API |
| GET | `/health` | Cek status server |
| GET | `/recommend/popular?top_n=3` | Produk terlaris (fallback) |
| GET | `/recommend/fbt/{sku_induk}?top_n=3` | "Sering Dibeli Bersamaan" per produk induk |
| POST | `/recommend/fbt` | FBT produk induk + isi keranjang |
| GET | `/recommend/fbt-variant/{ref_sku}?top_n=3` | FBT level varian |
| POST | `/recommend/fbt-variant` | FBT varian + isi keranjang |
| GET | `/recommend/user/{user_id}?top_n=3&mode=discovery` | "Rekomendasi Untukmu" per user |
| GET | `/products` | Daftar produk induk |
| GET | `/variants` | Daftar varian |
| GET | `/model/info` | Metadata dan metrik model |

Parameter:

- `top_n`: jumlah rekomendasi (produk induk maksimal 8, varian maksimal 10).
- `mode` (endpoint user): `discovery` (hanya produk yang belum pernah dibeli user) atau `repeat_ok` (produk lama boleh muncul lagi).
- `cart` (POST): daftar SKU yang sudah ada di keranjang (`sku_induk` untuk `/recommend/fbt`, `ref_sku` untuk `/recommend/fbt-variant`).

Kode status: `200` berhasil, `404` SKU tidak dikenal, `422` parameter tidak valid (misalnya `mode` salah atau `top_n` di luar batas), `501` model FBT varian tidak ada di bundle. User baru otomatis mendapat produk terlaris dengan `cold_start: true`.

Respons `/health` yang benar:

```json
{"status": "ok", "modes": ["discovery", "repeat_ok"], "n_products": 8, "n_variants": 25}
```

**Contoh GET `/recommend/fbt/CSW-TB01?top_n=3`:**

```json
{
  "sku_induk": "CSW-TB01",
  "recommendations": [
    {"sku_induk": "CSW-PC02", "name": "Pouch Custom", "featured_ref_sku": "CSW-PC02-MQB",
     "source": "rule", "support": 0.0846, "confidence": 0.4134, "lift": 1.6733}
  ]
}
```

**Contoh POST `/recommend/fbt`:**

```json
{"sku_induk": "CSW-TB01", "cart": ["CSW-PC02"], "top_n": 3}
```

**Contoh POST `/recommend/fbt-variant`:**

```json
{"ref_sku": "CSW-TB01-BW", "cart": ["CSW-PS04-MWO"], "top_n": 3}
```

Arti field respons: `source` = `rule` (dari aturan asosiasi) atau nilai lain berarti slot diisi produk terlaris (fallback); `support`, `confidence`, `lift` adalah metrik aturan asosiasi; `cold_start` = `true` untuk user baru tanpa riwayat; `featured_ref_sku` = varian yang dipajang sebagai wakil produk induk (untuk gambar dan harga di kartu produk).

**Cadangan tanpa API:** hasil siap pakai ada di `artifacts/` (`fbt_recommendations.json`, `user_recommendations.json`, `popular_products.json`) dan `seed_recommendation_outputs.sql` untuk dimasukkan ke database. API terutama dibutuhkan untuk rekomendasi berbasis isi keranjang secara real-time.

### 4.3 Langkah deploy dengan Azure CLI

Dijalankan dari dalam folder `kriyatrack-deploy`. Nama aplikasi harus unik se-Azure.

```bash
# 1. Login
az login

# 2. Buat resource group
az group create --name rg-kriyatrack --location southeastasia

# 3. Deploy (pertama kali 5-10 menit karena menginstal pandas, scikit-learn, mlxtend)
az webapp up --name kriyatrack-a26cs288 --resource-group rg-kriyatrack --runtime "PYTHON:3.12" --sku B1

# 4. Startup command
az webapp config set --resource-group rg-kriyatrack --name kriyatrack-a26cs288 \
  --startup-file "gunicorn -w 2 -k uvicorn.workers.UvicornWorker app.main:app --bind 0.0.0.0:8000 --timeout 180"

# 5. Build otomatis dan CORS
az webapp config appsettings set --resource-group rg-kriyatrack --name kriyatrack-a26cs288 \
  --settings SCM_DO_BUILD_DURING_DEPLOYMENT=true ALLOWED_ORIGINS="*"
```

`ALLOWED_ORIGINS="*"` cukup untuk masa pengembangan; ganti dengan domain website setelah tersedia. Untuk memperbarui model, ganti `artifacts/recommender_bundle.joblib` dan `artifacts/model_card.json`, lalu jalankan ulang langkah 3.

Catatan versi: model dilatih dengan Python 3.13 (lihat `model_card.json`), sedangkan runtime deploy di atas memakai `PYTHON:3.12`. Jika joblib gagal dimuat karena beda versi Python/numpy, coba `--runtime "PYTHON:3.13"` dan samakan versi library server dengan `model_card.json` (scikit-learn 1.6.1, pandas 2.2.3, mlxtend 0.23.4).

Setelah presentasi selesai, hapus resource agar kredit Azure tidak terpakai: `az group delete --name rg-kriyatrack`.

### 4.4 Cara menjalankan lokal, notebook, dan pengujian

**API lokal:**

```bash
cd kriyatrack-deploy
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload                        # buka http://127.0.0.1:8000/docs
```

**Notebook:**

1. Letakkan `recsys.py`, `test_recsys.py`, dan folder `data/` (5 file JSON + file Excel `Data_Recomendation.xlsx`, tulis dengan garis bawah agar terbaca notebook) di satu folder proyek (default Colab: `/content/drive/MyDrive/capstone`).
2. Jalankan `KriyaTrack_Recommender_System.ipynb` dari atas ke bawah; artefak ditulis ke `artifacts/`.
3. Pengujian otomatis: `pytest -q test_recsys.py` → **36 test lulus**.

---

## 5. Side Quest: Keseimbangan Data

**Kesimpulan jujur:** proyek ini adalah **sistem rekomendasi** (association rules dan ranking), bukan klasifikasi, sehingga **tidak ada label kelas** dan konsep "ketidakseimbangan kelas" tidak berlaku langsung. Penanganan seperti *oversampling*, *undersampling*, atau *class weight* **tidak dilakukan** karena tidak relevan.

Yang diperiksa pada EDA adalah distribusi data terkait:

- **Ukuran keranjang:** 45% order berisi 1 item, 35% berisi 2 item, 20% berisi 3 item.
- **Popularitas produk:** ada kemiringan (produk terlaris seperti Keychain jauh lebih sering muncul daripada produk lain).
- **Order per user:** rata-rata 2,31; 715 user punya ≥ 2 order dan 385 user punya ≥ 3 order.
- **Sparsity:** 59,6% (matriks user × produk induk) dan 85,0% (user × varian).

Kemiringan popularitas ditangani bukan dengan resampling, melainkan lewat desain evaluasi: semua model dibandingkan dengan baseline `Random` dan `Popularity`, pemilihan model memakai uji signifikansi bootstrap, dan strategi FBT memakai fallback popularitas. Distribusi per-kelas tidak diubah.

---

## 6. Side Quest: Peningkatan Kinerja Model

Teknik yang diterapkan adalah **penyetelan hyperparameter (grid search pada split validasi)** dan **perbaikan desain (fallback)**. **Augmentasi data tidak dilakukan**, karena data transaksi sintetis ini sudah dibangkitkan oleh generator dan menambah data buatan hanya akan memperkuat sifat generatornya.

### 6.1 FBT

| Perubahan | Sebelum | Sesudah | Pengaruh |
|---|---|---|---|
| Menambah fallback popularitas (test, K=3, ambang lift 1,2) | lift_valid: HitRate 0,619, NDCG 0,483, slot terisi 1,6/3 | lift_valid+pop: HitRate 0,834, NDCG 0,647, slot terisi 3/3 | **Naik signifikan** |
| Tuning `min_lift` (validasi, lift_valid+pop, NDCG@3) | min_lift 1,5 → 0,609 | min_lift 0,0 → 0,662 | Ambang lift yang makin longgar memberi skor validasi makin baik; dipilih `min_lift = 0,0` |
| Tuning level varian (grid min_support × urutan × min_lift) | NDCG validasi terburuk 0,157 | terbaik 0,239 (`min_support=0,003`, urut confidence, `min_lift=0`) | Pemilihan konfigurasi berpengaruh di validasi, tetapi pada test hasilnya setara `confidence_all` (CI95 memuat 0) |

### 6.2 Rekomendasi per user (tuning pada validasi, NDCG@3)

| Model | Mode | NDCG terburuk | NDCG terbaik | Param terbaik (ringkas) |
|---|---|---|---|---|
| SVD (MF) | discovery | 0,405 | 0,566 | `implicit`, 1 komponen |
| ALS | discovery | 0,374 | 0,527 | `implicit`, 2 faktor |
| User-KNN CF | discovery | 0,509 | 0,571 | `binary`, 10 tetangga |
| Item-KNN CF | discovery | 0,525 | 0,546 | `count`, 5 tetangga |
| Content-Based | discovery | 0,397 | 0,484 | tanpa bobot harga, `binary` |
| Association Rules | discovery | 0,482 | 0,523 | confidence, `min_lift` 1,2 |
| Hybrid (bobot simplex kelipatan 0,25) | discovery | — | 0,574 | Popularity 0,25, Item-KNN 0,25, Content-Based 0,5 |

Pengaruh pada data uji: tuning menaikkan skor validasi, tetapi **tidak membuat model personalisasi mengalahkan Popularity pada data uji** (lihat bagian 3.3), karena data tidak punya sinyal preferensi per-user. Ini bukan kegagalan tuning, melainkan sifat data.

Ablation tambahan:

- **Pembobotan interaksi (Item-KNN, test, discovery):** `binary` NDCG 0,535 → `count` 0,542 → `implicit_score` 0,558. Perbaikan kecil, tetapi Item-KNN tetap di bawah Popularity. `implicit_score` naik menurut qty dan ukuran keranjang namun dengan noise acak, sehingga tidak terbukti mencerminkan perilaku nyata.
- **Diversifikasi 1 varian per produk induk (FBT varian):** menurunkan skor (K=3: NDCG 0,237 → 0,219; K=5: 0,326 → 0,246), sehingga default **tidak dibatasi**.

---

## 7. Side Quest: Pengujian pada Data Uji

Data uji disisihkan dengan *leave-last-out* per user dan split temporal (tidak pernah disentuh saat tuning; ada pemeriksaan otomatis bahwa semua order train lebih awal dari order holdout). Metrik yang sesuai untuk rekomendasi: **Precision@3, Recall@3, HitRate@3, NDCG@3, MAP@3, Coverage**.

### 7.1 Hasil ringkas model final

| Komponen | Model final | Hasil data uji (K=3) |
|---|---|---|
| FBT level produk induk | lift_valid+pop (min_lift 0,0) | Precision 0,370, Recall 0,763, **HitRate 0,852**, NDCG 0,638, MAP 0,574 (649 seed) |
| FBT level varian | Aturan co-purchase varian + fallback | Precision 0,145, Recall 0,294, **HitRate 0,401**, NDCG 0,237, MAP 0,191 |
| Per user, mode `discovery` | Popularity | Precision 0,340, Recall 0,723, **HitRate 0,797**, NDCG 0,597, MAP 0,534 (528 user) |
| Per user, mode `repeat_ok` | Popularity | Precision 0,285, Recall 0,506, **HitRate 0,642**, NDCG 0,424, MAP 0,364 (715 user) |

Baseline acak untuk perbandingan: FBT induk HitRate 0,556; FBT varian 0,179; per-user `discovery` 0,697; `repeat_ok` 0,561. Karena baseline acak pada 8 produk sudah tinggi, angka mutlak harus selalu dibaca bersama baseline dan CI.

### 7.2 FBT level varian (25 varian)

| K | Strategi | Precision | Recall | HitRate | NDCG | MAP |
|---|---|---|---|---|---|---|
| 3 | confidence_all | 0,146 | 0,297 | 0,402 | 0,241 | 0,197 |
| 3 | **TERPILIH (aturan varian + fallback)** | 0,145 | 0,294 | 0,401 | 0,237 | 0,191 |
| 3 | induk → varian terlaris | 0,114 | 0,242 | 0,322 | 0,200 | 0,169 |
| 3 | popularity | 0,082 | 0,166 | 0,237 | 0,127 | 0,099 |
| 3 | random | 0,062 | 0,123 | 0,179 | 0,101 | 0,080 |
| 5 | confidence_all | 0,146 | 0,498 | 0,595 | 0,331 | 0,253 |
| 5 | **TERPILIH** | 0,145 | 0,492 | 0,586 | 0,326 | 0,248 |
| 5 | induk → varian terlaris | 0,085 | 0,306 | 0,394 | 0,229 | 0,186 |
| 5 | popularity | 0,085 | 0,285 | 0,394 | 0,181 | 0,129 |
| 5 | random | 0,063 | 0,220 | 0,299 | 0,143 | 0,102 |

Selisih terpilih vs baseline (K=3, CI95): vs random HitRate +0,222 [0,177; 0,267]; vs popularity +0,163 [0,120; 0,206]; vs induk→varian terlaris +0,079 [0,026; 0,128]; vs confidence_all −0,002 [−0,006; 0,003] (setara).

### 7.3 Cold-start (88 user baru)

| Strategi | HitRate | NDCG | Precision | Recall |
|---|---|---|---|---|
| Random | 0,625 | 0,339 | 0,231 | 0,411 |
| **Popularity** | 0,636 | 0,419 | 0,311 | 0,515 |
| Trending (half-life 90 hari) | 0,614 | 0,389 | 0,280 | 0,462 |

Dengan hanya 88 user baru, CI95 HitRate sangat lebar sehingga Popularity vs Random tidak dapat dibedakan pada HitRate; keunggulan Popularity lebih tampak pada NDCG dan Precision.

### 7.4 Pengujian perangkat lunak

`pytest test_recsys.py` → **36 test lulus**. Cakupan: kebenaran metrik, tidak ada kebocoran split, FP-Growth ≡ Apriori, kecocokan aturan dengan benchmark, kontrak tiap model (jumlah item, tanpa duplikat, determinisme, cold-start), serta ekspor artefak dan layanan serving. Skrip SQL juga divalidasi pada SQLite dengan *foreign key* aktif (tanpa pelanggaran) dan mode `discovery` terbukti tidak mengulang item yang sudah dibeli.

---

## 8. Side Quest: Model Tambahan

**Analisis kandidat model tambahan** (yang melengkapi model utama FBT level produk induk):

| Kandidat | Layak? | Alasan |
|---|---|---|
| Klasifikasi sentimen ulasan | ❌ | Tidak ada data ulasan pada dataset; membuat data ulasan sintetis hanya menambah data buatan tanpa nilai nyata |
| Personalisasi per user (CF, SVD, ALS, Hybrid) | ❌ | Tidak terbukti lebih baik dari Popularity (bagian 3.3); tidak ada sinyal selera per-user |
| Trending Popularity (cold-start) | ⚠️ Pelengkap | Setara dengan Popularity (CI95 memuat 0), tidak lebih baik |
| **FBT level varian (`ref_sku`)** | ✅ **Dipilih** | Punya sinyal nyata, lebih baik dari Popularity dan Random secara signifikan, dan langsung dibutuhkan UI |

**Model tambahan terpilih: FBT level varian.** Kartu produk di website menampilkan varian (misalnya *Tote Bag Kanvas Polos – Broken White*), sedangkan model utama bekerja di level produk induk (8 item). Model tambahan ini mempelajari aturan asosiasi langsung pada 25 varian (254 aturan, `min_support=0,003`, urut confidence, + fallback popularitas yang tidak boleh berasal dari produk induk yang sama dengan keranjang).

Alasan dan hasil:

- HitRate@3 = **0,401** vs Popularity 0,237 dan Random 0,179; HitRate@5 = **0,586** vs Popularity 0,394.
- Lebih baik dari pendekatan "aturan induk → varian terlaris" (HitRate@3 0,322); selisih signifikan.
- Disajikan lewat endpoint `/recommend/fbt-variant/{ref_sku}` (GET) dan `/recommend/fbt-variant` (POST, dengan isi keranjang), serta diekspor ke `fbt_recommendations_variant.json` serta tabel `rec_frequently_bought_together_variant` (125 baris).

Catatan: angka mutlak di level varian tidak sebanding dengan level induk (peluang acak hanya 3 dari 25), sehingga model dinilai terhadap baseline di level yang sama.

Analisis sentimen **tidak dibuat** dalam proyek ini.

---

## 9. Struktur Proyek dan Artefak

Susunan folder `capstone` di Google Drive:

```
capstone/
├── README.md                              # dokumen ini
├── KriyaTrack_Recommender_System.ipynb    # notebook utama (EDA, model, evaluasi, ekspor)
├── recsys.py                              # kode model (dipakai notebook dan backend)
├── test_recsys.py                         # 36 pengujian pytest
├── requirements.txt                       # dependensi training/notebook
├── deploy.zip                             # folder deploy API (FastAPI + bundle model)
├── PANDUAN_DEPLOY_API_KRIYATRACK.md       # panduan deploy Azure, endpoint, Postman
├── PENJELASAN_PROJECT_KRIYATRACK.md       # penjelasan project untuk pembaca baru
├── seed_kriyatack_recommendations.sql     # seed data awal dari tim Data Science
├── data/
│   ├── users.json, products.json, orders.json, order_items.json
│   ├── association_rules.json
│   └── Data_Recomendation.xlsx
└── artifacts/
    ├── fbt_recommendations.json           # Top-5 FBT per produk induk (40 baris)
    ├── fbt_recommendations_variant.json   # Top-5 FBT per varian (125 baris)
    ├── user_recommendations.json          # Top-5 per user, mode discovery dan repeat_ok (9.613 baris)
    ├── popular_products.json              # produk terlaris (fallback cold-start)
    ├── mined_rules.json, mined_rules_variant.json   # seluruh aturan FP-Growth
    ├── seed_recommendation_outputs.sql    # 4 tabel rec_* + INSERT
    ├── recommender_bundle.joblib          # model terlatih + RecommenderService
    └── model_card.json                    # konfigurasi, metrik, versi library
```

Folder `__pycache__/` di Drive hanya berisi file `.pyc` hasil eksekusi Python dan tidak diperlukan; boleh dihapus.

Tabel database: `rec_frequently_bought_together` (40 baris), `rec_frequently_bought_together_variant` (125), `rec_user_recommendations` (9.613), `rec_popular_products` (8). Model final dilatih ulang pada seluruh data sebelum diekspor (`model_card.json`: versi 1.1.0, dilatih 2026-12-19).

---

## 10. Keterbatasan dan Tindak Lanjut

**Keterbatasan**

- Data sintetis: struktur keranjang dibuat generator, selera per-user tidak ada, dan `implicit_score` tidak terbukti mencerminkan perilaku nyata.
- Katalog hanya 8 produk induk, sehingga banyak model berperilaku sama dan metrik sensitif terhadap baseline acak.
- Evaluasi per-user memakai ±715 user (±528 pada `discovery`), CI cukup lebar sehingga selisih kecil tidak dapat dibedakan dari noise.
- Evaluasi bersifat offline; dampak nyata pada klik/konversi perlu diukur lewat A/B test.
- Pemeriksaan terhadap file handoff `Data_Recomendation.xlsx` menemukan jumlah user unik yang tidak sama dengan sheet Assumptions (1.037 vs 1.204) dan kebocoran `purchase_order_count` pada stub matriks; stub tidak digunakan sebagai fitur. Split evaluasi tim tetap cocok dengan `eval_split` Excel.

**Tindak lanjut**

1. Gunakan FBT (produk induk dan varian) sebagai fitur utama, dan Popularity (mode `discovery`) untuk "Rekomendasi Untukmu".
2. Perbarui spesifikasi handoff: ganti "hanya VALID_RULE, urut lift" dengan konfigurasi hasil evaluasi + fallback.
3. Retrain berkala dengan menjalankan ulang notebook dan pantau drift lift dan HitRate.
4. Saat data transaksi asli tersedia, jalankan ulang seluruh pipeline dan pertimbangkan sinyal klik/add-to-cart; aturan seleksi otomatis akan memilih model personalisasi jika terbukti lebih baik.
5. Rencanakan A/B test (FBT baru vs aturan README handoff).

---

## 11. Model AI

Model rekomendasi (aturan asosiasi FP-Growth, FBT level produk induk dan varian, serta Popularity untuk "Rekomendasi Untukmu") disimpan dalam satu berkas bundle dan diunggah ke Google Drive pribadi. Akun **capstone@student.devacademy.id** diberi akses untuk melihat dan mengunduh berkas ini.

| Item | Keterangan |
|---|---|
| **Berkas model** | `recommender_bundle.joblib` (±43 KB) |
| **Link Google Drive** | https://drive.google.com/file/d/1ddseq4pF7tIB1lSJCyKtQWP89GGU4wMQ/view?usp=drivesdk |
| **Akses** | capstone@student.devacademy.id (lihat dan unduh) |
| **Versi model** | 1.1.0, dilatih 2026-12-19 (`model_card.json`) |
| **Metadata dan metrik** | `artifacts/model_card.json` |
| **Lingkungan pelatihan** | Python 3.13, scikit-learn 1.6.1, pandas 2.2.3, mlxtend 0.23.4 |

**Cara memakai:** letakkan `recommender_bundle.joblib` di folder `artifacts/` dan pastikan `recsys.py` berada di folder proyek (atau di `PYTHONPATH`), karena joblib membutuhkan kelas di dalamnya untuk memuat model.

```python
import joblib
bundle = joblib.load("artifacts/recommender_bundle.joblib")
```

Model yang sama dipakai oleh API di Azure (lihat bagian 4). Detail evaluasi dan perbandingan model ada di bagian 3 dan 7.
