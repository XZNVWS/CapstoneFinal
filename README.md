# KriyaTrack — Dasbor Pemantauan Bisnis & AI UMKM Chiessewby

**Tim Capstone:** A26-CS288 (Dicoding Asah 2026)
**Mitra UMKM:** `chiessewby` (Produk Fashion & Aksesori _Hand-Made_ Berbasis Sistem _Open Pre-Order_)
**Role / Fokus Modul:** Data Science (`DS269B6Y1138` — Muhammad Fajriansyah Al Amin)

---

## 1. Latar Belakang & Penyelesaian Permasalahan Bisnis

### Permasalahan Awal UMKM `chiessewby`

UMKM `chiessewby` menjalankan model bisnis _made-by-order_ melalui sesi _Open Pre-Order (PO)_. Sebelumnya, seluruh pencatatan pesanan, spesifikasi kustomisasi variasi, rekapitulasi barang per sesi PO, serta pelacakan status pembayaran dilakukan secara manual melalui tulisan tangan. Kondisi ini menimbulkan beberapa hambatan operasional dan strategis:

1. **Kesulitan Pemilahan Produksi:** Pemilik usaha kesulitan merekap kebutuhan bahan baku dan variasi produk yang harus diproduksi ketika volume pesanan melonjak dalam satu sesi PO.
2. **Minimnya Visibilitas Performa Produk:** Belum ada pemantauan terukur mengenai SKU induk/variasi mana yang menyumbang volume tertinggi (_fast-moving_) maupun kontribusi pendapatan terbesar (_high-revenue_).
3. **Strategi Penawaran Belum Berbasis Data:** Penentuan paket produk (_bundling_) dan promosi diskon dilakukan berdasarkan intuisi, belum memanfaatkan pola pembelian bersamaan pelanggan (_market basket pattern_).

### Solusi yang Dikembangkan (Perspektif Data Science)

Melalui pipeline Data Science dan **Dasbor Analitik KriyaTrack**, permasalahan tersebut diselesaikan melalui empat pilar utama:

1. **Standardisasi & Validasi Skema Data Relasional:** Menyusun struktur data bersih dan terintegrasi (`orders`, `order_items`, `products`, dan `users`) untuk menghilangkan pencatatan manual yang terpisah-pisah.
2. **Pemantauan Kinerja Real-Time via KPI & Analisis Pareto:** Menyajikan metrik pendapatan bersih, _Average Order Value_ (AOV), _lead time_ pengerjaan PO, serta peringkat performa 8 SKU induk (25 variasi) secara otomatis.
3. **Rekomendasi Paket Bundling Berbasis Market Basket Analysis:** Mengidentifikasi pasangan produk dengan korelasi pembelian bersamaan tertinggi (_Lift_ > 1,0) untuk mendukung strategi _cross-selling_ dan penyusunan paket promo PO.
4. **Integrasi Proyeksi Pendapatan AI:** Menyambungkan tren historis 24 bulan dengan proyeksi pendapatan 6 bulan ke depan untuk membantu perencanaan kapasitas produksi dan stok bahan baku.

---

## 2. Struktur Data & Catatan Cakupan

- **Sumber Dataset:** Dataset simulasi terstruktur (`Data Recomendation.xlsx`, `orders.json`, `order_items.json`, `products.json`, `users.json`, dan `association_rules.json`).
- **Cakupan Data:** **2.400 transaksi pesanan** dari **1.037 pelanggan simulasi** yang mencakup **8 SKU induk (25 variasi produk)** pada periode 24 bulan (`2024-12` s.d. `2026-11`).
- **Catatan Keterbatasan:** Seluruh dataset yang digunakan pada tahap evaluasi ini merupakan **data sintetis/simulasi** yang dirancang mengikuti karakteristik katalog serta pola _Open PO_ UMKM `chiessewby`. Hasil temuan bersifat indikatif dan siap dikalibrasi ulang secara otomatis menggunakan fitur unggah data mandiri saat transaksi riil berjalan.

---

## 3. Exploratory Data Analysis (EDA) & Kesimpulan Temuan Utama

Berdasarkan analisis eksplorasi data pada notebook `KriyaTrack_EDA_Association_Rules.ipynb` dan agregasi dasbor, diperoleh empat kesimpulan utama:

### A. Performa Produk Induk (`sku_induk`) & Variasi (`ref_sku`)

- **Pendorong Volume Pesanan (_Fast-Moving Items_):** Kategori aksesori harian dengan harga terjangkau mendominasi kuantitas unit terjual, dipimpin oleh **Keychain Handmade (`CSW-KC03`)**, **Scrunchie Handmade (`CSW-SC05`)**, dan **Phone Strap Custom (`CSW-PS04`)**.
- **Pendorong Utama Pendapatan (_High-Revenue Drivers_):** Produk bernilai transaksi tinggi seperti **Tote Bag Handmade (`CSW-TB01`)** dan **Gift Set Handmade (`CSW-GS08`)** memberikan kontribusi terbesar terhadap total _Net Revenue_ dan mendongkrak _Average Order Value_ (AOV).

### B. Pola Keranjang Belanja (_Basket Size_) & Segmen Pelanggan

- Transaksi terbagi ke dalam pembelian tunggal (_single-item_) serta pembelian multi-item (2–3 jenis produk dalam satu pesanan) yang terklaster ke dalam persona belanja tematik seperti _Campus Daily Carry_, _Compact Organizer Set_, dan _Gift Graduation Set_.
- Pesanan tersebar di 10 wilayah pelanggan utama (antara lain Samarinda, Balikpapan, Banjarmasin, Surabaya, Bandung, dan Jakarta Selatan), memberikan gambaran prioritas logistik pengiriman saat sesi PO ditutup.

### C. Hasil Market Basket Analysis (Aturan Asosiasi Produk)

Ekstraksi aturan asosiasi menggunakan algoritma **FP-Growth** menghasilkan 6 pasangan kategori produk utama yang lolos kriteria validitas bisnis (**`VALID_RULE`**, nilai _Lift_ > 1,0):

| Pasangan Produk (Antecedent $\leftrightarrow$ Consequent)  |  Co-Occurrence  |  Support  |  Confidence Tertinggi  | Nilai Lift | Interpretasi Bisnis                                             |
| :--------------------------------------------------------- | :-------------: | :-------: | :--------------------: | :--------: | :-------------------------------------------------------------- |
| **Crochet Flower (`CSW-CF06`) + Gift Set (`CSW-GS08`)**    |   125 pesanan   |   5,21%   | 58,69% (`GS08 → CF06`) |  **3,34**  | Asosiasi terkuat; sangat ideal untuk paket hadiah/wisuda.       |
| **Gift Set (`CSW-GS08`) + Mini Wallet (`CSW-MW07`)**       |   97 pesanan    |   4,04%   | 45,54% (`GS08 → MW07`) |  **2,72**  | Pelanggan paket hadiah cenderung melengkapi dengan dompet mini. |
| **Pouch Custom (`CSW-PC02`) + Tote Bag (`CSW-TB01`)**      |   203 pesanan   |   8,46%   | 41,34% (`TB01 → PC02`) |  **1,67**  | Pasangan fungsional harian (_Campus/Daily Carry_).              |
| **Crochet Flower (`CSW-CF06`) + Mini Wallet (`CSW-MW07`)** |   111 pesanan   |   4,63%   |           —            |  **1,57**  | Kombinasi aksesori personal & hadiah berasosiasi positif.       |
| **Mini Wallet (`CSW-MW07`) + Pouch Custom (`CSW-PC02`)**   |   132 pesanan   |   5,50%   |           —            |  **1,33**  | Segmen _Compact Organizer Set_ (penyimpanan ringkas).           |
| **Phone Strap (`CSW-PS04`) + Scrunchie (`CSW-SC05`)**      | **238 pesanan** | **9,92%** |           —            |  **1,28**  | Frekuensi pembelian bersamaan tertinggi (_high-volume add-on_). |

---

## 4. Rekomendasi Strategis untuk UMKM `chiessewby`

1. **Penyusunan Paket Bundling Tematik Saat Open PO:**
   - **Paket Gift & Graduation:** Menggabungkan _Gift Set Handmade (`CSW-GS08`)_ dengan _Crochet Flower (`CSW-CF06`)_ atau _Mini Wallet (`CSW-MW07`)_ dengan harga paket khusus guna meningkatkan AOV.
   - **Paket Daily Organizer:** Menggabungkan _Tote Bag (`CSW-TB01`)_ dan _Pouch Custom (`CSW-PC02`)_ untuk menyasar segmen mahasiswa/pekerja.
2. **Strategi _Add-On_ Kasir & Kesiapan Bahan Baku Fast-Moving:**
   - Menawarkan _Scrunchie (`CSW-SC05`)_, _Phone Strap (`CSW-PS04`)_, dan _Keychain (`CSW-KC03`)_ sebagai produk tambahan (_add-on_) pada halaman konfirmasi pesanan serta memastikan stok bahan baku ketiganya selalu aman sebelum membuka sesi PO.
3. **Alokasi Kapasitas Produksi Berbasis Proyeksi:**
   - Menggunakan grafik proyeksi pendapatan 6 bulan ke depan pada dasbor untuk menjadwalkan pengadaan bahan baku utama lebih awal menjelang periode lonjakan pesanan musiman.

---

## 5. Fitur Utama Dasbor

- **KPI Eksekutif:** Total Pendapatan Bersih (dengan perbandingan _Month-over-Month_), Total Pesanan Selesai, _Average Order Value_ (AOV), dan rata-rata _Lead Time_ pengerjaan Pre-Order.
- **Integrasi Forecasting 6 Bulan (AI):** Menampilkan grafik sambung dari data aktual 24 bulan (`2024-12` s.d. `2026-11`) ke proyeksi 6 bulan ke depan (`2026-12` s.d. `2027-05`) lengkap dengan pita estimasi $\pm 8\%$.
- **Performa SKU & Efisiensi Diskon:** Analisis Pareto produk induk, variasi SKU terlaris, serta sebaran efektivitas diskon terhadap kuantitas penjualan.
- **Simulator Rekomendasi _Frequently Bought Together_:** Menampilkan performa persona keranjang belanja dan simulasi langsung rekomendasi pasangan produk berbasis aturan asosiasi tervalidasi (`Lift > 1.0`).
- **Pembaruan Data Mandiri (`st.file_uploader`):** Mendukung unggah file ekspor pesanan baru (`.xlsx` / `.csv`) maupun pembaruan file hasil _forecasting_ tim AI Engineer.

---

## 6. Testing & Validation (Rekonsiliasi & Pengujian Fungsional)

1. **Validasi Integritas Data:** Seluruh 2.400 pesanan, 1.037 pengguna unik, dan 25 variasi SKU telah diverifikasi bebas dari _missing value_ pada kolom kunci (`order_id`, `sku_induk`, `nomor_referensi_sku`, `qty`, `line_subtotal_net`) maupun duplikasi item pesanan.
2. **Rekonsiliasi Silang Notebook vs Dasbor:** Seluruh angka agregasi total pendapatan, jumlah unit per SKU, AOV, dan metrik aturan asosiasi (_support_, _confidence_, _lift_) pada `app.py` telah dicocokkan dengan keluaran skrip `pandas` di `KriyaTrack_EDA_Association_Rules.ipynb` dengan tingkat kesesuaian **100%**.
3. **Pengujian Interaktivitas Filter & Kondisi Kosong:** Pengujian kombinasi filter periode sesi PO, kategori produk, dan kota pengiriman berjalan responsif serta telah dilengkapi penanganan kondisi data kosong (_empty state_) untuk mencegah galat pembagian nol.

---

## 7. Cara Menjalankan di Lokal (Windows / VS Code)

1. Buka folder `kriyatack-dashboard` di Visual Studio Code.
2. Buat dan aktifkan virtual environment, lalu instal dependensi:
   ```bash
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. Jalankan aplikasi Streamlit:
   ```bash
   streamlit run app.py
   ```

---

## 8. Panduan Integrasi Web untuk Fullstack

Setelah dasbor di-_deploy_ ke **Streamlit Community Cloud**, gunakan parameter query `?embed=true` pada URL saat menyematkan dasbor ke dalam aplikasi web utama KriyaTrack menggunakan tag `<iframe>` (lihat detail lengkap pada `FRONTEND_INTEGRATION.md`):

```html
<iframe
  src="https://URL-DEPLOYMENT-STREAMLIT-KAMU.streamlit.app/?embed=true&theme=light&label=name"
  width="100%"
  height="900"
  frameborder="0"
  sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-popups"
></iframe>
```
