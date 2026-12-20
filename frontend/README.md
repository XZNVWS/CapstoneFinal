# KriyaTrack

Sistem manajemen data pesanan dan pelacakan Pre-Order (PO) berbasis web untuk UMKM **chiessewby** (fashion & aksesoris hand-made). Aplikasi internal ini menggantikan pencatatan manual sesi Open PO: input pesanan custom, filter status, pelacakan pelunasan, hingga asisten AI analitik.

Dibangun dengan **Next.js 16 (App Router)**, **React 19**, **TypeScript**, dan **Tailwind CSS 4**.

## Arsitektur & sumber data

Browser tidak pernah memanggil backend secara langsung. Semua permintaan lewat route Next.js: proxy menyuntikkan `X-API-Key`, meneruskan `Authorization: Bearer` dari cookie HttpOnly, dan otomatis mencoba refresh token saat backend membalas 401.

| Fitur | Sumber data |
| --- | --- |
| Login, refresh token, logout | Backend `/api/v1/auth/*` (Supabase Auth) melalui `/api/auth/login` & `/api/auth/logout` |
| Daftar, detail, tambah, edit, ubah status, DP/pelunasan, hapus pesanan | Backend `/api/v1/orders*` (Supabase) melalui `/api/backend/...` |
| Form publik & form batch (kirim pesanan) | `POST /api/submissions` divalidasi di server lalu diteruskan ke backend `/api/v1/orders` (tanpa fallback file lokal) |
| Ringkasan & analitik dashboard | Dihitung di klien dari daftar pesanan backend |
| Prediksi & analitik lanjutan (`/prediksi`) | Embed dashboard Streamlit (tema mengikuti mode terang/gelap) |
| Asisten AI | Backend `/api/v1/ai/chat`; nama model dibaca dari `/api/v1/health` |
| Definisi batch/pertanyaan form (`/batch`) | UI `/batch` menyimpan konfigurasi lokal di `localStorage` (`kriyatrack.batches.local.v1`), sementara route `/api/batches*` meneruskan ke backend `/api/v1/batches` & `/api/v1/public/batches` |
| Arsip pesanan yang dihapus (`/riwayat/dihapus`) | `localStorage` browser ini saja (backend menghapus permanen) |
| Preferensi UI & cache | `localStorage`: tema, sidebar, bahasa, identitas sesi, cache pesanan, cache ringkasan AI, riwayat chat AI |

## Petunjuk Setup Environment & Menjalankan Aplikasi

### 1. Prasyarat
- **Node.js** versi 20 atau lebih baru dan **npm**.
- Akses ke layanan backend KriyaTrack (`KRIYATRACK_API_BASE_URL` dan `KRIYATRACK_API_KEY`).

### 2. Instalasi & Konfigurasi Environment
1. Clone repositori lalu masuk ke direktori proyek:
   ```bash
   git clone https://github.com/sultannn30/capstone-project.git
   cd capstone-project
   ```
2. Pasang seluruh dependensi:
   ```bash
   npm install
   ```
3. Salin template `.env.example` menjadi `.env.local` (file ini tidak di-commit ke Git):
   ```bash
   cp .env.example .env.local
   ```
4. Isi variabel environment di `.env.local`:
   ```env
   KRIYATRACK_API_BASE_URL=https://capstone-project-production-7c35c3f2.up.railway.app
   KRIYATRACK_API_KEY=<api-key-backend>
   ```

### 3. Menjalankan Aplikasi
- **Mode pengembangan (development):**
  ```bash
  npm run dev
  ```
- **Mode produksi (production):**
  ```bash
  npm run build
  npm run start
  ```

Buka [http://localhost:3000](http://localhost:3000). Rute `/` mengarah ke `/dashboard`; bila belum ada sesi valid, pengguna dialihkan ke `/login`.

## Tautan Model ML & Layanan Terkait

Repositori ini merupakan antarmuka **Front-End** yang terhubung secara *decoupled* ke backend dan model Machine Learning tim (tidak memuat file model ML secara lokal di browser):

- **Model Forecasting Pendapatan (Random Forest `.joblib`):** [Repo Model & FastAPI](https://github.com/happy-ending-forever/forecasting-rf-model.git) | [Notebook Training (Colab)](https://colab.research.google.com/drive/1By5bUKcEkAtLAe0tp05J-NWLw0qSj1K5?usp=sharing) | Endpoint: `https://forecasting-rf-model-production.up.railway.app/`
- **Model Sistem Rekomendasi (FBT & Popularity):** [Folder Model Drive](https://drive.google.com/drive/folders/1R4b_5jF1ireoI_jkM18e5Yr0clSztXCi?usp=drive_link) | [Notebook](https://drive.google.com/file/d/1C0Orj8omxIP-U7I17eWTcCeKvHt9j8_I/view?usp=drive_link) | Endpoint: `https://kriyatrack-a26cs288.azurewebsites.net/docs`
- **Dashboard Analitik (Streamlit):** `https://dashboard-capstone-project-y2dumclbvlzshjhnrrq5us.streamlit.app/` (ditampilkan pada menu `/prediksi`)

### Akun login

Tidak ada akun demo bawaan. Login memakai akun nyata yang terdaftar di Supabase Auth backend (kredensial demo lama sudah tidak berlaku dan ditolak backend). Buat akun lewat repo backend:

```bash
node scripts/create-user.mjs <email> [password] [--role=admin|user]
```

Opsi **Ingat saya** menyimpan sesi hingga 30 hari; tanpa opsi tersebut cookie sesi berlaku sampai tab ditutup.

## Rute utama

| Rute | Isi |
| --- | --- |
| `/login` | Autentikasi split-screen dengan pratinjau dashboard |
| `/dashboard` | Halaman awal: KPI rentang tanggal, Ringkasan Analitik AI, grafik tren & kategori, sebaran status, pesanan terbaru, tagihan jatuh tempo, kesiapan produksi |
| `/pesanan` | Pusat Pesanan PO — tab **Semua pesanan**: tabel aktif, KPI, filter status/tanggal, pencarian, paginasi |
| `/pesanan/baru` | Tab **Input baru**: kartu item berulang (produk, size, warna, jumlah, harga) dengan validasi klien |
| `/pelacakan` | Tab **Progres & pelunasan**: pembaruan status dan pencatatan pembayaran pesanan aktif |
| `/pelacakan/[id]` | Detail pesanan, edit detail, stepper status, ringkasan pembayaran/DP, riwayat status, hapus |
| `/riwayat` | Tab **Riwayat selesai**: arsip pesanan selesai dan filter tanggal |
| `/riwayat/dihapus` | Tab **Dihapus**: arsip lokal pesanan yang pernah dihapus dari browser ini |
| `/alert` | Pusat notifikasi/peringatan otomatis (kritis, peringatan, info) |
| `/pengaturan` | Profil pemilik, sesi, preferensi, dan pintasan |
| `/prediksi` | Dashboard analitik & prediksi (embed Streamlit) |
| `/batch` | Form builder batch Open PO: produk, harga, opsi size/warna, pertanyaan custom, tenggat, status |
| `/form` | Form pemesanan publik (tanpa login) untuk batch aktif |
| `/form?batch=<slug>` | Form pemesanan custom satu batch (tanpa login) |

### Route API internal

| Route | Fungsi |
| --- | --- |
| `POST /api/auth/login` | Login ke backend, menyetel cookie HttpOnly `kt_access_token` & `kt_refresh_token` plus cookie penanda sesi |
| `POST /api/auth/logout` | Revoke token di backend (best-effort) dan menghapus semua cookie sesi |
| `GET/POST/PATCH/PUT/DELETE /api/backend/[...path]` | Proxy ke backend; hanya untuk sesi valid; menyuntik `X-API-Key`, meneruskan Bearer, auto-refresh token |
| `POST /api/submissions` | Publik. Validasi isi & harga di server lalu meneruskan pesanan ke backend; mengembalikan error backend bila gagal |
| `GET/POST /api/batches`, `GET/PATCH/DELETE /api/batches/[id]` | CRUD definisi batch yang diteruskan ke backend `/api/v1/batches` (publik ke `/api/v1/public/batches`) |

## Perilaku penting

- **Proteksi rute:** `proxy.ts`, layout `(app)`, dan seluruh route internal memerlukan cookie penanda sesi **dan** token HttpOnly yang disetel server saat login. Cookie penanda saja tidak cukup. Cookie HttpOnly tidak dapat ditulis JavaScript browser.
- **Format kode PO:** dibuat backend dengan format `PO-<YYYYMMDD UTC>-<4 karakter alfanumerik>`.
- **Aturan status:** maju berurutan `DP → Produksi → Pelunasan → Siap Kirim → Selesai`. Loncat maju boleh selama sisa pembayaran Rp 0; status tidak boleh mundur. Tombol ke `Siap Kirim` terkunci selama sisa pembayaran > Rp 0. Status `Selesai` memindahkan pesanan dari daftar aktif ke `/riwayat`.
- **Pembayaran:** `DP / terbayar` dapat dinaikkan lewat detail pesanan atau **Catat Pelunasan**; nominal tidak dapat diturunkan dan tidak boleh melebihi total. Semua perubahan dikirim ke backend (`PATCH /api/v1/orders/:id/status`), lalu tampilan diperbarui dari respons backend.
- **Edit & hapus:** edit detail memakai `PATCH /api/v1/orders/:id` dan tersembunyi untuk pesanan `Selesai`. Hapus memakai `DELETE /api/v1/orders/:id` (dengan `?force=true` untuk `Selesai`); data lokal baru dihapus setelah backend mengonfirmasi. Error backend ditampilkan di UI.
- **Sinkronisasi:** dashboard mengambil daftar pesanan backend saat halaman dibuka, saat tab kembali fokus, dan setiap 20 detik; daftar backend menggantikan cache lokal. Bila backend tidak dapat dihubungi, cache lokal terakhir tetap ditampilkan.
- **Form publik:** terbuka tanpa login. Opsi produk/size/warna diambil dari batch berstatus `open` bila ada, jika tidak dari katalog. Harga tidak dipercaya dari browser: form umum memakai harga katalog, form batch memakai harga definisi batch di server. Satu item = satu `POST /api/submissions`; pelanggan tidak mengunggah bukti pembayaran (field `proofImage` hanya untuk data lama). Pesanan masuk dengan DP Rp 0.
- **Jawaban pertanyaan batch:** backend belum punya kolom batch/jawaban pada pesanan, sehingga jawaban digabung ke `notes` (dipotong maksimal 500 karakter) agar tetap tersimpan.
- **Arsip dihapus:** karena backend menghapus permanen, jejak pesanan yang dihapus disimpan di `localStorage` browser yang melakukan penghapusan (`kriyatrack.deleted-orders.v1`, maksimal 100 entri) dan tidak tersinkron antar perangkat.
- **Asisten AI:** tombol gelembung melayang di semua halaman fitur; riwayat chat di `localStorage` (`kriyatrack.ai.chat.v1`). Balasan dari backend; bila gagal memakai fallback aturan lokal. Badge model membaca `ai_model` dari `/api/v1/health` (fallback `z-ai/glm-5.3:free`).
- **Alert otomatis:** kritis bila `Siap Kirim` masih bersisa tagihan; peringatan bila belum lunas > 3 hari, DP diam > 2 hari, produksi > 7 hari, atau menunggu pelunasan > 3 hari; info bila siap dikirim.

## Struktur singkat

```text
app/
  (app)/                # area internal terproteksi (shell + OrdersProvider)
    dashboard/          # ringkasan & analitik
    batch/              # form builder batch
    pesanan/            # tabel PO & input baru
    pelacakan/          # daftar & detail status/pembayaran
    riwayat/            # arsip selesai & arsip lokal dihapus
    alert/              # pusat notifikasi
    pengaturan/         # profil, sesi, preferensi
    prediksi/           # embed Streamlit
  api/
    auth/               # login & logout (token HttpOnly)
    backend/            # proxy ber-API key ke backend
    batches/            # CRUD batch → backend /api/v1/batches
    submissions/        # penerimaan form publik → backend orders
  form/                 # form publik (tanpa login)
  login/                # halaman login
features/               # modul fitur: ai, alerts, analytics, auth, batches, dashboard, orders, public-form, settings
shared/                 # komponen & util bersama (tipe, ikon, i18n, tema, sidebar)
proxy.ts                # guard rute internal
```

## Skrip

```bash
npm run dev        # server pengembangan
npm run build      # build produksi
npm run start      # menjalankan hasil build
npm run lint       # ESLint
npm run typecheck  # pemeriksaan TypeScript tanpa emit
```

## Deployment

Deploy ke Vercel (`https://kriyatrack.vercel.app`) dengan environment variable server-side:

- `KRIYATRACK_API_BASE_URL` — base URL backend Railway
- `KRIYATRACK_API_KEY` — API key backend (jangan pakai prefix `NEXT_PUBLIC_`)

## Keterbatasan yang diketahui

- **Persistensi batch di UI `/batch`** saat ini masih memakai `localStorage` (`kriyatrack.batches.local.v1`), sementara route API `/api/batches*` sudah diteruskan ke backend `/api/v1/batches`.
- **Jawaban batch** saat ini disimpan di kolom `notes` pesanan (maks. 500 karakter). Setelah backend punya skema batch pada pesanan, jawaban bisa disimpan terstruktur.
- **Arsip dihapus** hanya tersedia di browser yang menghapus dan dapat hilang bila data situs dibersihkan.
- **Akun login** harus dibuat terlebih dahulu di Supabase Auth backend; tidak ada registrasi mandiri dari FE.
