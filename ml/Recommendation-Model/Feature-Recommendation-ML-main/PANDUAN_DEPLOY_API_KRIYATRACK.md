# KriyaTrack — Sistem Rekomendasi Produk untuk UMKM Handmade Chiessewby

**Tim A26-CS288 · Capstone Asah Boutique UMKM**
**Penulis:** Farrel Ardan Awaly, Next-Gen AI Engineer (kode student ae528b6y0578)
**Versi dokumen:** 2 (diperbarui 19 Des 2026; menggantikan `PENJELASAN_PROJECT_KRIYATRACK.md`)

Dokumen ini menjelaskan seluruh project dari nol, ditulis agar bisa dipahami oleh orang yang belum pernah melihat kodenya: dosen/penilai, anggota tim lain, atau developer yang meneruskan. Ringkasan untuk penilaian ada di `README.md`; panduan deploy rinci ada di `PANDUAN_DEPLOY_API_KRIYATRACK.md`.

> **Penting: seluruh data bersifat sintetis (hasil simulasi), bukan transaksi asli Chiessewby.**
> Semua angka akurasi di dokumen ini hanya berlaku untuk data simulasi dan harus diuji ulang begitu data asli tersedia.

**Ringkasan perubahan dari versi 1:** angka baris Random pada bagian 7.2 diselaraskan dengan notebook dan `model_card.json`; rentang baseline acak diperbaiki; endpoint disesuaikan dengan API yang benar-benar di-deploy di Azure; daftar file disesuaikan dengan isi folder Drive; status audit kode diverifikasi langsung dari `recsys.py` (8 dari 10 poin sudah diperbaiki sepenuhnya, 1 sebagian, 1 belum); nama file Excel sudah diperbaiki.

---

## 1. Latar belakang dan tujuan

Chiessewby adalah UMKM yang menjual produk handmade (tote bag, pouch, scrunchie, gantungan kunci, dan sebagainya). KriyaTrack adalah website/aplikasi pelacakan pesanan untuk toko ini. Project ini menambahkan dua fitur rekomendasi ke website:

| Fitur di website | Pertanyaan yang dijawab | Contoh |
|---|---|---|
| **Sering Dibeli Bersamaan** (*Frequently Bought Together*, FBT) | "Orang yang membeli produk ini biasanya juga membeli apa?" | Di halaman Tote Bag muncul Pouch Custom |
| **Rekomendasi Untukmu** (per user) | "Produk apa yang cocok ditampilkan untuk pembeli ini?" | Beranda pembeli `sim_buyer_0915` |

Bagian machine learning (notebook + modul Python) menghasilkan rekomendasi tersebut. Developer web (Fullstack) mengambilnya lewat **API yang sudah di-deploy di Azure** atau lewat tabel SQL.

## 2. Istilah penting (glosarium singkat)

| Istilah | Arti sederhana |
|---|---|
| **SKU induk** (`sku_induk`) | Jenis produk, misalnya `CSW-TB01` = Tote Bag. Ada 8 produk induk. |
| **Varian** (`ref_sku`) | Versi spesifik dari produk induk, misalnya `CSW-TB01-BW` = Tote Bag Kanvas Polos Broken White. Ada 25 varian. |
| **Keranjang / basket** | Semua item dalam satu pesanan (1–3 item di data ini). |
| **Support** | Persentase pesanan yang memuat kombinasi produk tertentu. |
| **Confidence** | Dari semua pesanan yang memuat produk A, berapa persen yang juga memuat B. |
| **Lift** | Seberapa jauh A dan B muncul bersama dibanding kalau keduanya independen. Lift > 1 berarti saling menarik, lift sekitar 1 berarti kebetulan. |
| **Association rule** | Aturan "A → B" beserta support, confidence, dan lift-nya. |
| **FP-Growth / Apriori** | Algoritma untuk menemukan kombinasi produk yang sering muncul bersama. |
| **Collaborative Filtering (CF)** | Rekomendasi berdasarkan kemiripan perilaku antar pembeli atau antar produk. |
| **Cold-start** | Pembeli baru yang belum punya riwayat, sehingga tidak bisa dipersonalisasi. |
| **Implicit score** | Skor minat tersirat dari perilaku (misalnya jumlah beli), bukan rating eksplisit. |
| **Fallback** | Cadangan: kalau aturan tidak cukup, isi slot dengan produk terlaris. |
| **HitRate@3 / NDCG@3** | Metrik akurasi: apakah produk yang benar-benar dibeli muncul di 3 rekomendasi teratas, dan seberapa tinggi posisinya. |

## 3. Isi paket (file-file project)

Susunan folder `capstone` di Google Drive:

### Data (hasil simulasi, "Stage 2 Final") — folder `data/`

| File | Isi | Jumlah baris |
|---|---|---|
| `users.json` | Pembeli: `user_id`, `name`, `city` | 1.037 |
| `products.json` | Katalog varian: `sku_induk`, `ref_sku`, `name`, `variant`, `category`, `price` | 25 |
| `orders.json` | Header pesanan: `order_id`, `user_id`, `order_timestamp`, `po_session`, `basket_size`, `bundle_persona` | 2.400 |
| `order_items.json` | Item per pesanan: `ref_sku`, `qty`, `line_subtotal`, `implicit_score` | 4.200 |
| `association_rules.json` | Benchmark analisis keranjang belanja (28 pasangan produk induk) | 28 |
| `Data_Recomendation.xlsx` | Stub matriks user–item dan split evaluasi | — |
| `seed_kriyatack_recommendations.sql` (di root folder) | DDL + `INSERT` seluruh tabel di atas untuk PostgreSQL/MySQL | — |

> **Catatan nama file Excel:** sebelumnya file ini bernama `Data Recomendation.xlsx` (pakai spasi) sehingga notebook (yang mencari `Data_Recomendation.xlsx`) melewati sel pemeriksaan Excel. Nama file sudah diperbaiki di Drive; jalankan ulang notebook agar hasil pemeriksaannya tercatat.

### Kode

| File | Fungsi |
|---|---|
| `recsys.py` | Seluruh logika: muat data, split, metrik, mining aturan, model rekomendasi, ekspor artefak, dan `RecommenderService` untuk backend |
| `KriyaTrack_Recommender_System.ipynb` | Notebook utama (Colab): EDA → evaluasi → FBT → model per user → ekspor → pengujian |
| `test_recsys.py` | Tes otomatis (`python -m pytest -q test_recsys.py`) |
| `requirements.txt` | Dependensi untuk training/notebook (numpy, pandas, scipy, scikit-learn, mlxtend, joblib, matplotlib, seaborn, jupyter, nbformat, pytest, fastapi, uvicorn) |
| `deploy.zip` | Folder deploy API: `app/main.py` (FastAPI), `artifacts/`, `recsys.py`, `requirements.txt`, `.deployment` |

### Dokumen

| File | Isi |
|---|---|
| `README.md` | Ringkasan project untuk penilaian: masalah, sumber, perbandingan model, deploy, side quest |
| `PANDUAN_DEPLOY_API_KRIYATRACK.md` | Cara menjalankan, deploy ke Azure, daftar endpoint, pengujian Postman |
| `PENJELASAN_PROJECT_KRIYATRACK_v2.md` | Dokumen ini |

Dokumen handoff awal dari tim Data Science (misalnya README handoff dan `dokumentasi_dataset.md`) tidak ada di folder Drive. Dokumen lama `dokumentasi_dataset.md` tidak cocok dengan data final (menyebut 30 SKU dan kolom `antecedent/consequent`); acuan yang benar adalah JSON Stage 2.

### Artefak hasil training — folder `artifacts/`

`fbt_recommendations.json`, `fbt_recommendations_variant.json`, `user_recommendations.json`, `popular_products.json`, `mined_rules.json`, `mined_rules_variant.json`, `seed_recommendation_outputs.sql`, `recommender_bundle.joblib`, `model_card.json`.

Folder `__pycache__/` di Drive hanya berisi file `.pyc` hasil eksekusi Python dan tidak diperlukan.

## 4. Data: apa isinya dan apakah dapat dipercaya

### 4.1 Gambaran data

* **Periode:** 4 Des 2024 – 24 Nov 2026, dua sesi pre-order (`PO-1` 1.219 pesanan, `PO-2` 1.181 pesanan).
* **Ukuran keranjang:** 1 item = 1.080 pesanan (45%), 2 item = 840 (35%), 3 item = 480 (20%).
* **Persona pembelian:** 6 pola bundel (misalnya `Aesthetic_Phone_Hair`, `Campus_Daily_Carry`, `Gift_Graduation_Set`) ditambah pesanan 1 item.
* **Katalog:** 8 produk induk, 25 varian, harga Rp15.000–Rp175.000.

### 4.2 Hasil pemeriksaan integritas

| Pemeriksaan | Hasil |
|---|---|
| Nilai kosong (null) | 0 di semua file |
| Primary key duplikat | 0 |
| Foreign key yatim (`orders→users`, `items→orders`, `items→products`) | 0 |
| Pesanan tanpa item / user tanpa pesanan / produk tidak pernah terjual | 0 / 0 / 0 |
| `basket_size` sama dengan jumlah baris item sebenarnya | Cocok 100% |
| SKU yang sama muncul dua kali dalam satu pesanan | 0 |
| Jumlah `INSERT` di file SQL vs JSON | Cocok (1.037 / 25 / 2.400 / 4.200 / 28) |
| **Hitung ulang 28 aturan asosiasi dari `order_items`** | **28/28 cocok** (co-occurrence, support, confidence, lift; selisih lift maksimum 0,00005) |

Label `VALID_RULE` pada benchmark konsisten dengan ambang lift 1,2 dan support 1,5%: ada 6 aturan valid (PAIR-01, 03, 08, 09, 10, 12) dan 22 tidak valid. Contoh batas: PAIR-06 (lift 1,1988) tidak valid, PAIR-01 (lift 1,282) valid. Pemeriksaan ini dijalankan otomatis di notebook (bagian 5.2) setiap kali dijalankan.

### 4.3 Catatan khusus tentang data

1. **`line_subtotal` ≠ `price × qty` pada 35,6% baris** (hanya 64,4% yang sama). Rasio 0,889–1,0, artinya data mensimulasikan **diskon** sampai sekitar 11%. Ini disengaja, bukan error, tetapi backend jangan memvalidasi subtotal dengan rumus harga × jumlah.
2. **`implicit_score` hanya naik menurut `qty` dan ukuran keranjang, ditambah noise acak.** Skor ini tidak terbukti mencerminkan perilaku nyata.
3. **Tidak ada selera konsisten per pembeli.** Persona antar pesanan seorang user hampir kebetulan (peluang persona sama 0,266 vs kebetulan 0,260; uji χ² p = 0,842), dan tingkat beli ulang (38,6%) sama dengan nilai harapan jika pilihan independen (38,7%). Akibatnya, personalisasi sulit mengalahkan popularitas pada data ini (lihat bagian 7).
4. **Kemiringan popularitas.** Produk terlaris (Keychain) jauh lebih sering terjual daripada produk lain. Ini tidak ditangani dengan resampling karena tugasnya rekomendasi (tanpa label kelas), tetapi lewat baseline Popularity, uji signifikansi, dan fallback.

## 5. Cara kerja sistem

```
Data JSON ──► load_data() ──► tabel item gabungan
                                  │
               ┌──────────────────┴───────────────────┐
               ▼                                      ▼
   Mining aturan (FP-Growth)                 Matriks user × produk
   → FBTRecommender                          → model per user
   (aturan urut lift                         (Popularity terpilih; CF, SVD, ALS,
    + fallback produk terlaris)               Content-Based, Hybrid sebagai pembanding)
               │                                      │
               └──────────► export_artifacts() ◄──────┘
                                  │
        JSON + SQL (tabel rec_*) + recommender_bundle.joblib
                                  │
                ┌─────────────────┴─────────────────┐
                ▼                                   ▼
       API FastAPI di Azure App Service     Seed SQL ke database
                │
                ▼
       Website / backend Fullstack
```

### 5.1 Fitur "Sering Dibeli Bersamaan"

1. Semua pesanan diubah menjadi keranjang berisi daftar produk.
2. FP-Growth menemukan kombinasi yang sering muncul (ambang support ≥ 1,5%).
3. Aturan diurutkan berdasarkan **lift** (tertinggi dulu), tanpa ambang lift (`min_lift = 0,0`, hasil tuning pada data validasi).
4. Jika aturan kurang dari jumlah slot yang diminta, slot sisanya diisi **produk terlaris** (*fallback*).
5. Produk yang sudah ada di keranjang (dan, pada level varian, varian dari induk yang sama) tidak direkomendasikan.

Ada dua level: **level induk** (8 produk, untuk endpoint utama) dan **level varian** (25 `ref_sku`, untuk kartu produk). Level varian memakai `min_support = 0,003` dan urutan confidence (hasil tuning). Setiap hasil memuat kunci `sku_induk` dan alias `item` dengan nilai sama (di level varian isinya adalah `ref_sku`).

### 5.2 Fitur "Rekomendasi Untukmu"

Ada dua mode:

* **`discovery`:** hanya produk yang **belum pernah dibeli** user. Mode ini yang dipakai di beranda.
* **`repeat_ok`:** produk yang pernah dibeli boleh muncul lagi.

User baru (*cold-start*) otomatis mendapat produk terlaris. Model akhir yang terpilih lewat aturan seleksi otomatis adalah **Popularity**: model personalisasi hanya dipakai jika terbukti lebih baik secara statistik (CI95 selisih NDCG@3 terhadap Popularity seluruhnya di atas 0). Pada data sintetis ini tidak ada yang lolos.

> Pada mode `discovery`, user yang sudah membeli banyak jenis produk punya kurang dari 5 kandidat baru, jadi barisnya memang kurang dari 5 (407 user). Total baris `rec_user_recommendations` yang benar adalah **9.613**. Frontend melengkapi sisanya dari `popular_products`.

### 5.3 Model yang dicoba

| Model | Peran | Hasil |
|---|---|---|
| FP-Growth / Apriori | Mining aturan FBT | Dipakai (FP-Growth identik dengan Apriori) |
| Popularity, Trending, Random | Baseline | Popularity dipilih untuk per-user |
| Item-KNN, User-KNN, SVD, ALS | Personalisasi (CF/MF) | Diuji, tidak mengalahkan Popularity |
| Content-Based | Berdasarkan atribut produk | Lebih buruk (katalog hanya 8 produk) |
| Hybrid, Association-per-user | Gabungan sinyal | Diuji, tidak signifikan |
| TensorFlow / NCF | — | **Tidak dipakai** (rata-rata ±2,3 pesanan per user dan 8 item, terlalu kecil, rawan overfit) |

## 6. Cara evaluasi (agar angka tidak menyesatkan)

* **Per user:** *leave-last-out*. Pesanan terakhir tiap user (yang punya ≥ 2 pesanan) disembunyikan sebagai ujian: 715 user, 1.260 baris (528 user pada mode `discovery`). Penyetelan parameter memakai pemisahan kedua di dalam data latih, jadi data uji tidak tersentuh.
* **FBT:** pemisahan berdasarkan waktu 60/20/20 (1.440 / 480 / 480 order). Setiap item di pesanan uji (≥ 2 item) menjadi *seed*; item lain di keranjang yang sama dianggap jawaban benar. 649 seed.
* **Metrik @3:** Precision, Recall, HitRate, NDCG, MAP, Coverage; selang kepercayaan 95% (bootstrap) dan uji bootstrap berpasangan.
* **Baseline acak wajib dibaca.** Dengan hanya 8 produk, tebakan acak sudah memiliki HitRate@3 sekitar 0,56–0,70 (FBT 0,556; per user `repeat_ok` 0,561 dan `discovery` 0,697). Di level varian (25 item) HitRate@3 acak hanya 0,179.

## 7. Hasil utama (data uji sintetis, dari notebook dan `model_card.json`)

### 7.1 Sering Dibeli Bersamaan, level induk (649 seed)

| Strategi | HitRate@3 | NDCG@3 | Slot terisi (rata-rata) |
|---|---|---|---|
| Random | 0,556 | 0,333 | 3,0 |
| Popularity | 0,647 | 0,455 | 3,0 |
| Aturan README handoff apa adanya (hanya VALID_RULE, tanpa fallback) | 0,619 | 0,483 | **1,6** |
| README handoff + fallback terlaris | 0,834 | 0,647 | 3,0 |
| **Terpilih** (lift ↓, support ≥ 1,5%, + fallback) | **0,852** | 0,638 | 3,0 |

**Pelajaran utama:** aturan VALID_RULE saja hanya mengisi rata-rata 1,6 dari 3 slot (Keychain, produk terlaris, bahkan tidak punya aturan valid). **Fallback adalah perbaikan terbesar.** Setelah slot terisi, selisih antar varian ranking kecil dan tidak signifikan; beberapa strategi sederhana (`confidence_all`, `cooc_count`) bahkan memperoleh NDCG test sedikit lebih tinggi (0,662), tetapi konfigurasi dipilih lewat validasi, bukan lewat test.

### 7.2 Rekomendasi per user (K = 3)

| Model | Discovery (HitRate / NDCG) | Repeat_ok (HitRate / NDCG) |
|---|---|---|
| Random | 0,697 / 0,452 | 0,561 / 0,300 |
| **Popularity (final)** | **0,797 / 0,597** | **0,642 / 0,424** |
| Item-KNN | 0,759 / 0,542 | 0,604 / 0,361 |
| SVD | 0,797 / 0,602 | 0,624 / 0,407 |
| ALS | 0,769 / 0,560 | 0,589 / 0,374 |
| Hybrid (tuned) | 0,778 / 0,562 | 0,662 / 0,421 |

Uji signifikansi vs Popularity (selisih NDCG@3): SVD dan Trending setara; User-KNN, Hybrid, ALS, Item-KNN, Association Rules, dan Content-Based lebih buruk atau setara pada salah satu mode. Tidak ada model personalisasi yang terbukti lebih baik, sehingga Popularity dipakai.

### 7.3 FBT level varian (25 varian)

Aturan level varian + fallback mencapai HitRate@3 **0,401** dan NDCG@3 **0,237**, jauh di atas Popularity (0,237 / 0,127) dan Random (0,179 / 0,101); pada K=5 HitRate 0,586 vs Popularity 0,394. Angka level varian **tidak boleh dibandingkan langsung** dengan level induk karena peluang tebak acaknya berbeda (25 vs 8 item).

### 7.4 Cold-start (88 user baru)

Popularity (HitRate 0,636; NDCG 0,419) sedikit lebih baik dari Random (0,625; 0,339) dan Trending (0,614; 0,389). Dengan hanya 88 user, selang kepercayaan lebar sehingga HitRate-nya tidak bisa dibedakan secara statistik.

## 8. Cara menggunakan hasilnya (untuk developer web)

### 8.1 Menjalankan ulang

1. Taruh folder proyek (`recsys.py`, `test_recsys.py`, `data/`, notebook) di Google Drive, default `MyDrive/capstone/`.
2. Buka notebook di Colab, pilih **Run all** (sekitar 1 menit, tidak perlu GPU). Sel pertama memasang library dan masuk ke folder proyek.
3. Hasil tertulis di `artifacts/`.

Dependensi utama: pandas, numpy, scipy, scikit-learn, mlxtend, joblib.

### 8.2 Urutan seeding database

`users` → `products` → `orders` → `order_items` → `association_rules`, lalu `seed_recommendation_outputs.sql` (tabel `rec_*`).

### 8.3 Tiga jalur integrasi

**A. API di Azure (disarankan; sudah berjalan).** Base URL `https://kriyatrack-a26cs288.azurewebsites.net`, dokumentasi interaktif di `/docs`.

| Method | Route | Fitur |
|---|---|---|
| GET | `/recommend/fbt/{sku_induk}?top_n=3` | Sering Dibeli Bersamaan (produk induk) |
| POST | `/recommend/fbt` | FBT + isi keranjang (`sku_induk`, `cart`, `top_n`) |
| GET | `/recommend/fbt-variant/{ref_sku}?top_n=3` | FBT level varian |
| POST | `/recommend/fbt-variant` | FBT varian + isi keranjang |
| GET | `/recommend/user/{user_id}?top_n=3&mode=discovery` | Rekomendasi Untukmu |
| GET | `/recommend/popular?top_n=3` | Produk terlaris (fallback) |
| GET | `/health`, `/products`, `/variants`, `/model/info` | Status dan metadata |

SKU tidak dikenal menghasilkan 404, parameter tidak valid (misalnya `mode` salah) menghasilkan 422, dan user baru otomatis `cold_start: true`. Cara deploy, pengujian Postman, dan contoh kode JavaScript ada di `PANDUAN_DEPLOY_API_KRIYATRACK.md`.

**B. Backend non-Python (paling sederhana):** seed SQL, lalu endpoint hanya `SELECT`.

```sql
-- FBT level induk
SELECT * FROM rec_frequently_bought_together
 WHERE sku_induk = ? ORDER BY rank_no LIMIT 3;

-- FBT level varian
SELECT * FROM rec_frequently_bought_together_variant
 WHERE ref_sku = ? ORDER BY rank_no LIMIT 3;

-- Rekomendasi per user (jika kosong -> user baru, pakai tabel populer)
SELECT * FROM rec_user_recommendations
 WHERE user_id = ? AND mode = 'discovery' ORDER BY rank_no LIMIT 3;
SELECT * FROM rec_popular_products ORDER BY rank_no LIMIT 3;
```

Gabungkan dengan tabel `products` lewat `featured_ref_sku` untuk nama varian, harga, dan stok. Cek stok (`stock > 0`) tetap dilakukan backend.

**C. Layanan Python sendiri:** `RecommenderService.load("artifacts/recommender_bundle.joblib")` (butuh `recsys.py`; samakan versi library dengan `model_card.json`).

### 8.4 Artefak yang dihasilkan

| File | Isi |
|---|---|
| `fbt_recommendations.json` / `_variant.json` | Top-5 FBT per produk / per varian (`source` = `rule` atau `popularity_fallback`) |
| `user_recommendations.json` | Top-5 per user per mode |
| `popular_products.json` | Fallback user baru |
| `mined_rules*.json` | Semua aturan hasil FP-Growth (untuk audit) |
| `seed_recommendation_outputs.sql` | 4 tabel `rec_*` + `INSERT` |
| `recommender_bundle.joblib` | Model + layanan (samakan versi library dengan `model_card.json`) |
| `model_card.json` | Konfigurasi, metrik, versi library (model v1.1.0, dilatih 2026-12-19) |

## 9. Pengujian dan audit kode

`test_recsys.py` berisi **36 tes** (lulus semua pada eksekusi notebook 19 Des 2026) mencakup: kebenaran metrik, tidak ada kebocoran split, FP-Growth setara Apriori, kecocokan aturan dengan benchmark JSON, kontrak tiap model (tanpa duplikat, `discovery` tidak mengulang item, deterministik, cold-start), FBT level varian, serta ekspor artefak dan layanan serving. Skrip SQL juga divalidasi di SQLite dengan *foreign key* aktif.

### 9.1 Temuan audit dan statusnya

| # | Temuan | Status |
|---|---|---|
| 1 | Mode `discovery` bisa merekomendasikan item yang sudah dibeli bila kandidat baru kurang dari K | **Diperbaiki** (diuji otomatis di notebook) |
| 2 | `ranking_metrics` membagi dengan nol untuk user tanpa item relevan (NaN) | **Diperbaiki** |
| 3 | Kunci `"sku_induk"` dipakai untuk `ref_sku` di FBT level varian | **Diperbaiki:** ditambah alias `item` |
| 4 | Ekspor SQL tidak aman di-re-run (`INSERT` ganda) dan satu `INSERT` berisi 9.613 baris | **Diperbaiki:** ada `DELETE FROM` sebelum `INSERT`, dan `INSERT` dipecah per 500 baris |
| 5 | `featured_variants` memicu `KeyError` untuk produk yang belum pernah terjual | **Belum diperbaiki:** ada `return` sebelum blok `if products is not None`, sehingga blok pengaman tidak pernah jalan (kode mati). Tidak terpicu pada data sekarang karena seluruh produk pernah terjual |
| 6 | `RandomRec` memakai seed yang sama tiap panggilan, sehingga semua user mendapat urutan acak identik | **Diperbaiki:** seed per user (`[SEED, indeks user]`) |
| 7 | `np.log(0)` pada fitur harga di Content-Based | **Diperbaiki:** memakai `np.log1p` |
| 8 | `SVDRec` gagal jika katalog hanya 1 item | **Diperbaiki:** muncul pesan error yang jelas ("butuh minimal 2 item") |
| 9 | `load_data`: tidak ada cek folder, `how="left"` bisa menyisipkan NaN diam-diam | **Sebagian:** `validate="m:1"` sudah ditambahkan pada merge, tetapi belum ada cek folder `data/` dan cek NaN setelah merge |
| 10 | Teks metadata TF-IDF jadi NaN jika ada kolom kosong; `build_matrix` crash jika `implicit_score` tidak ada | **Diperbaiki:** `fillna("")` pada teks, dan fallback `implicit_score` dari `qty` |

Status di atas diverifikasi dengan membaca `recsys.py` di Drive (19 Des 2026). Dua hal tersisa (poin 5 dan sebagian poin 9) belum menimbulkan masalah pada data sekarang, tetapi bisa muncul begitu data asli masuk (produk baru yang belum laku, kolom kosong, dan sebagainya).

### 9.2 Catatan teknis saat menjalankan di Colab

* `test_recsys.py` dijalankan lewat subprocess, jadi selalu membaca `recsys.py` terbaru dari Drive.
* Sel notebook yang memakai `import recsys as r` tetap memegang versi lama di memori. Setelah mengedit `recsys.py`, jalankan `importlib.reload(r)` atau **Runtime → Restart session**, lalu jalankan ulang sel pembuat model dan ekspor.
* Nama file Excel di `data/` harus `Data_Recomendation.xlsx` (sudah benar sekarang) agar sel pemeriksaan Excel tidak dilewati.

## 10. Keterbatasan

* **Data sintetis.** Tidak ada selera per user dan `implicit_score` tidak terbukti bermakna, sehingga kemenangan Popularity atas personalisasi bukan bukti bahwa personalisasi buruk pada data asli.
* **Katalog hanya 8 produk induk**, jadi tebakan acak pun sudah cukup akurat dan angka mutlak sulit ditafsirkan.
* Keputusan memilih model personalisasi memakai data uji dua kali (untuk pelaporan dan keputusan go/no-go). Dengan data asli sebaiknya disediakan pemisahan khusus.
* Evaluasi bersifat *offline*. Dampak sebenarnya (klik, tambah ke keranjang) perlu A/B test di website.
* Eksekusi SQL baru diuji di SQLite. Belum diuji di PostgreSQL/MySQL sungguhan.
* Model dilatih dengan Python 3.13, sedangkan runtime deploy di panduan memakai Python 3.12; jika model gagal dimuat, coba runtime 3.13.

## 11. Rekomendasi tindak lanjut

1. Pakai konfigurasi FBT terpilih **beserta fallback** (jangan hanya aturan VALID_RULE dari README handoff).
2. Rapikan `featured_variants` (hapus `return` yang membuat blok pengaman tidak jalan) dan tambahkan cek folder serta NaN di `load_data` (bagian 9.1 poin 5 dan 9).
3. Latih ulang berkala dengan menjalankan ulang notebook, lalu deploy ulang API (ganti `recommender_bundle.joblib` dan `model_card.json`).
4. Saat data asli tersedia, aturan seleksi otomatis akan memilih model personalisasi bila memang terbukti lebih baik; tambahkan sinyal perilaku nyata (kunjungan produk, *add-to-cart*).
5. Setelah website punya domain, ganti `ALLOWED_ORIGINS="*"` di Azure dengan domain itu.
6. Jalankan A/B test sebelum menjadikannya andalan di produksi.
7. Setelah penilaian selesai, hapus resource Azure agar kredit tidak terpakai (`az group delete --name rg-kriyatrack`).

## 12. Tanya jawab singkat

**Mengapa memakai Popularity untuk rekomendasi per user, padahal ada model yang lebih canggih?**
Karena pada data ini model canggih tidak terbukti lebih baik secara statistik. Aturan seleksi otomatis memilih model sederhana kecuali model lain unggul jelas.

**Mengapa tidak memakai deep learning (TensorFlow)?**
Data terlalu kecil (sekitar 2,3 pesanan per user dan hanya 8 produk), sehingga risiko overfit tinggi dan manfaatnya tidak terukur.

**Mengapa user tertentu mendapat kurang dari 5 rekomendasi?**
Itu hasil mode `discovery`: produk yang sudah dibeli tidak ditampilkan lagi. Jika user sudah membeli banyak jenis, yang tersisa memang sedikit. Frontend melengkapi dari produk terlaris.

**Apakah angka akurasinya bisa dipercaya?**
Angka tersebut valid untuk data simulasi ini saja. Gunakan sebagai bukti bahwa pipeline bekerja dan terukur, bukan sebagai janji performa di dunia nyata.

**Apakah file JSON-nya sudah benar?**
Ya. Struktur, relasi, dan 28 aturan asosiasi sudah diverifikasi ulang (bagian 4.2). Satu hal yang perlu diketahui: subtotal sudah termasuk diskon.

**Di mana API-nya dan bagaimana mencobanya?**
Di `https://kriyatrack-a26cs288.azurewebsites.net/docs`. Request pertama bisa lambat (30–60 detik) karena aplikasi baru bangun dan memuat model.
