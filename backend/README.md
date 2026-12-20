# KriyaTrack: Backend API

Bagian **backend** dari KriyaTrack, sistem manajemen data pesanan dan pelacakan Pre-Order berbasis web untuk UMKM **chiessewby** (Capstone Asah 2026, tim **A26-CS288**). Folder ini hanya memuat backend. Front-end, model ML, dan dashboard ada di folder terpisah di akar repo.

## 1. Deskripsi Singkat Proyek

KriyaTrack menggantikan pencatatan pesanan Open PO yang sebelumnya ditulis tangan. Backend ini menyediakan REST API (`/api/v1`) yang:

- mencatat dan melacak pesanan (status `DP → Produksi → Pelunasan → Siap Kirim → Selesai`, tidak boleh mundur, dan "Siap Kirim"/"Selesai" hanya bila sudah lunas);
- mengelola batch Open PO dan form pemesanan publik;
- menyajikan forecasting pendapatan (model Random Forest hasil ekspor AI Engineer, dijalankan langsung di dalam backend, ditambah model statistik pembanding);
- menyediakan fitur AI (chat berkonteks data, estimasi pesanan, analisis forecast) lewat OpenRouter. Kunci AI hanya tersimpan di server;
- menangani login lewat Supabase Auth, validasi input (Joi), API key server-ke-server, dan pembatasan laju (rate limit).

**Teknologi:** Node.js 22, Express 5, TypeScript (dijalankan dengan `tsx`), Supabase (PostgreSQL + Auth), OpenRouter. Deploy: Railway.

Dokumentasi lengkap: [docs/API.md](docs/API.md) (kontrak endpoint), [docs/FRONTEND_INTEGRATION.md](docs/FRONTEND_INTEGRATION.md) (integrasi Next.js), [docs/DEPLOY_RAILWAY.md](docs/DEPLOY_RAILWAY.md) (deploy), [docs/ADAPTASI_BATCH_FORM.md](docs/ADAPTASI_BATCH_FORM.md) (batch dan form publik).

## 2. Petunjuk Setup Environment

**Prasyarat**
- Node.js **22 atau lebih baru** (lihat `.node-version`) dan npm.
- Opsional: proyek Supabase (untuk data persisten) dan akun OpenRouter (untuk fitur AI).

**Langkah**
```bash
cd backend
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Lalu isi `.env`. Semua nilai di `.env.example` hanya contoh, jadi jangan memakai nilainya apa adanya.

| Variabel | Fungsi |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database persisten. **Jika dikosongkan, backend berjalan dalam mode memory/demo** (data hilang saat server berhenti) |
| `SUPABASE_ANON_KEY` | Opsional, untuk login. Kosong = memakai service-role key |
| `API_KEY` | Kunci server-ke-server (header `X-API-Key`), minimal 24 karakter. Wajib di produksi. Buat dengan `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` |
| `AUTH_REQUIRED` | `true` = endpoint data wajib Bearer token milik admin. Bawaan `false` |
| `FRONTEND_URL` | Origin front-end yang diizinkan CORS (pisahkan dengan koma) |
| `OWNER_EMAIL`, `ADMIN_EMAILS` | Email yang otomatis berperan admin |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL` | Mengaktifkan fitur AI. Tanpa kunci, endpoint AI membalas 503 |
| `RATE_LIMIT_PER_MIN`, `AI_RATE_LIMIT_PER_MIN`, `AUTH_RATE_LIMIT_PER_MIN` | Batas permintaan per IP per menit (bawaan 120 / 20 / 10) |
| `PORT`, `TRUST_PROXY` | Port server dan jumlah proxy di depan server |

> **Keamanan:** jangan pernah memasukkan `.env` ke repositori atau ZIP. Hanya `.env.example` yang boleh dibagikan.

**Database Supabase (opsional, untuk data persisten)**
1. Buat proyek Supabase, lalu jalankan skrip SQL di folder [`supabase/`](supabase) lewat SQL Editor:
   - `core_schema_patch.sql`: penyesuaian tabel pesanan (termasuk status "Selesai")
   - `batches_schema.sql`: tabel batch Open PO
   - `forecasting_lab_schema.sql`: tabel riwayat Forecasting Lab
2. **Keterbatasan yang perlu diketahui:** tabel dasar `orders`, `order_status_logs`, dan `historical_sales` dibuat langsung di Supabase dan belum tersedia sebagai berkas SQL di repo. `core_schema_patch.sql` hanya menyesuaikan tabel yang sudah ada. Untuk mencoba backend tanpa menyiapkan tabel itu, gunakan mode memory (kosongkan `SUPABASE_*`).

**Membuat akun login (Supabase Auth)**
```bash
node scripts/create-user.mjs <email> [password] [--role=admin|user]
```

## 3. Tautan Model ML

| Model | Lokasi |
|---|---|
| Random Forest (pohon hasil ekspor, format JSON, dimuat langsung oleh backend) | [`server/data/rf_chiessewby_trees.json`](server/data/rf_chiessewby_trees.json). Dimuat otomatis oleh `server/rfModel.ts`, tidak perlu mengunduh apa pun |
| Model asli (`.joblib`) dan kode pelatihan | **[ISI: tautan unduh dari AI Engineer]**. Kode pelatihan ada di folder [`../ml`](../ml) |

Backend **tidak** memanggil layanan FastAPI. Inferensi Random Forest dihitung di Node dari pohon yang sudah diekspor ke JSON. Model statistik pembanding (Holt-Winters, seasonal linear, weighted moving average, ensemble) ada di `server/forecasting.ts` dan tidak memerlukan berkas model.

Catatan: prediksi saat ini memakai data historis sintetis. Evaluasi ulang model perlu dilakukan setelah transaksi nyata chiessewby tersedia.

## 4. Cara Menjalankan Aplikasi

```bash
npm run dev      # mode pengembangan (hot reload), http://localhost:3000
npm start        # mode produksi (NODE_ENV=production)
npm run lint     # pemeriksaan tipe TypeScript
```

**Cek server berjalan**
```bash
curl http://localhost:3000/api/v1/health
```
Respons `storage: "supabase"` berarti terhubung ke database, dan `storage: "memory"` berarti mode demo.

**Contoh memanggil API** (jika `API_KEY` diisi, kirim di header `X-API-Key`)
```bash
curl http://localhost:3000/api/v1/orders -H "X-API-Key: <API_KEY>"
```

**Endpoint utama** (rincian dan contoh di [docs/API.md](docs/API.md))

| Kelompok | Endpoint |
|---|---|
| Kesehatan | `GET /api/v1/health` |
| Autentikasi | `POST /api/v1/auth/login`, `refresh`, `logout`, `GET /auth/me` |
| Pesanan | `GET/POST /api/v1/orders`, `PATCH /orders/:id`, `PATCH /orders/:id/status`, `DELETE /orders/:id` |
| Batch Open PO | `/api/v1/batches` (admin), `/api/v1/public/batches` (publik) |
| Prediksi | `/api/v1/predictions/*`, `POST /api/forecast`, `/api/forecast/history`, `/api/forecast/analyze` |
| Fitur AI | `POST /api/v1/ai/chat`, `/ai/estimate-order`, `/ai/analyze-forecast` |

**Struktur kode**
```
server.ts              entry point dan rute HTTP
server/
  repo.ts              lapisan data (Supabase / fallback in-memory)
  validation.ts        skema Joi
  forecasting.ts       model statistik
  forecastingLab.ts    Forecasting Lab (Random Forest) + rfModel.ts
  ai.ts                integrasi OpenRouter
  routes/auth.ts       rute login
  middlewares/         API key, rate limit, autentikasi
  data/                model Random Forest (JSON)
supabase/              skrip SQL
scripts/               skrip bantu (buat akun)
docs/, docs-site/      dokumentasi API dan situs dokumentasinya
frontend/              prototipe lama (Vite + React), BUKAN front-end produksi
```

Front-end produksi (Next.js) ada di folder [`../frontend`](../frontend).

**Deploy:** lihat [docs/DEPLOY_RAILWAY.md](docs/DEPLOY_RAILWAY.md). Konfigurasi deploy ada di `railway.json` dan health check di `/api/v1/health`.

> Proyek ini belum memiliki pengujian otomatis. Pengujian dilakukan manual terhadap endpoint di lingkungan deploy.
