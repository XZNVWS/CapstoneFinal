# KriyaTrack

Sistem manajemen data pesanan dan pelacakan Pre-Order berbasis web untuk UMKM **chiessewby** (fashion dan aksesori handmade dengan sistem made-by-order). Proyek Capstone **Asah 2026** (led by Dicoding, supported by GoTo), tim **A26-CS288**.

KriyaTrack menggantikan pencatatan pesanan Open PO yang sebelumnya ditulis tangan. Pemilik usaha dapat mencatat pesanan, melacak status DP sampai Selesai, membuka form pemesanan publik, membaca tren penjualan, melihat prediksi pendapatan, dan bertanya ke asisten AI.

Proyek ini **decoupled**: front-end, backend, model ML, dan dashboard dikembangkan sebagai komponen terpisah. Repositori ini menyatukan keempatnya dalam satu folder per komponen.

## Peta Komponen dan README

Setiap komponen punya README sendiri berisi deskripsi, setup environment, dan cara menjalankan.

| Folder | Komponen | Bidang | README |
|---|---|---|---|
| [`backend/`](backend) | REST API (Node.js, Express, TypeScript), Supabase, integrasi AI | Full-Stack | [backend/README.md](backend/README.md) |
| [`frontend/`](frontend) | Aplikasi web (Next.js, React, TypeScript, Tailwind CSS) | Full-Stack | [frontend/README.md](frontend/README.md) |
| [`ml/`](ml) | Model forecasting pendapatan (Random Forest, FastAPI) | AI Engineer | [ml/model_forecast/forecasting-rf-model-main/README.md](ml/model_forecast/forecasting-rf-model-main/README.md) |
| [`dashboard/`](dashboard) | Dasbor analitik dan rekomendasi produk (Streamlit) | Data Science | [dashboard/README.md](dashboard/README.md) |

Dokumen tambahan:

| Dokumen | Isi |
|---|---|
| [backend/docs/API.md](backend/docs/API.md) | Kontrak endpoint backend, format respons, kode HTTP, aturan bisnis |
| [backend/docs/FRONTEND_INTEGRATION.md](backend/docs/FRONTEND_INTEGRATION.md) | Integrasi Next.js dengan backend (proxy, API key, CORS) |
| [backend/docs/DEPLOY_RAILWAY.md](backend/docs/DEPLOY_RAILWAY.md) | Deploy backend ke Railway |
| [backend/docs/ADAPTASI_BATCH_FORM.md](backend/docs/ADAPTASI_BATCH_FORM.md) | Batch Open PO dan form pemesanan publik |
| [frontend/DEPLOY.md](frontend/DEPLOY.md) | Deploy front-end ke Vercel |

## Arsitektur

```
Browser
   │
   ▼
Front-end Next.js (Vercel)
   │  proxy server-side: menyisipkan X-API-Key, meneruskan token login
   ▼
Backend Express (Railway) ──► Supabase (PostgreSQL + Auth)
   │
   ├──► OpenRouter (LLM untuk chatbot dan analisis AI)
   └──► Model Random Forest (pohon hasil ekspor, dijalankan di dalam backend)

Dashboard Streamlit ──► ditampilkan di menu "Prediksi" pada front-end (embed)
```

- Browser tidak memanggil backend secara langsung. Semua permintaan lewat route Next.js.
- Backend **tidak** memanggil layanan FastAPI di folder `ml/`. Model Random Forest diekspor menjadi JSON (`backend/server/data/rf_chiessewby_trees.json`) lalu dihitung langsung di backend. Layanan FastAPI di `ml/` berdiri sendiri dan dipakai oleh AI Engineer.
- Kunci AI (OpenRouter) hanya tersimpan di server.

## Tautan Model ML

| Model | Lokasi |
|---|---|
| Forecasting pendapatan (Random Forest, `.joblib`) | [ml/model_forecast/forecasting-rf-model-main/rf_chiessewby.joblib](ml/model_forecast/forecasting-rf-model-main/rf_chiessewby.joblib) |
| Kode serving model (FastAPI) | [ml/model_forecast/forecasting-rf-model-main/main.py](ml/model_forecast/forecasting-rf-model-main/main.py) |
| Notebook pelatihan forecasting | [Google Colab](https://colab.research.google.com/drive/1By5bUKcEkAtLAe0tp05J-NWLw0qSj1K5?usp=sharing) |
| Model sistem rekomendasi (FBT dan Popularity) | [Folder model di Google Drive](https://drive.google.com/drive/folders/1R4b_5jF1ireoI_jkM18e5Yr0clSztXCi?usp=drive_link) |
| Notebook sistem rekomendasi | [Google Drive](https://drive.google.com/file/d/1C0Orj8omxIP-U7I17eWTcCeKvHt9j8_I/view?usp=drive_link) |
| Model forecasting versi JSON untuk backend | [backend/server/data/rf_chiessewby_trees.json](backend/server/data/rf_chiessewby_trees.json) |

## Urutan Menjalankan di Lokal

Prasyarat: Node.js 22 atau lebih baru (backend dan front-end), Python 3.12 (ML dan dashboard).

1. **Backend** (port 3000): ikuti [backend/README.md](backend/README.md). Tanpa kredensial Supabase, backend berjalan dalam mode memory (data demo).
2. **Front-end** (port 3000, jalankan di port lain jika backend aktif): ikuti [frontend/README.md](frontend/README.md). Isi `KRIYATRACK_API_BASE_URL` dan `KRIYATRACK_API_KEY` di `.env.local`.
3. **Dashboard** (opsional): ikuti [dashboard/README.md](dashboard/README.md).
4. **Model ML** (opsional): ikuti [ml/model_forecast/forecasting-rf-model-main/README.md](ml/model_forecast/forecasting-rf-model-main/README.md).

Backend dan front-end sama-sama memakai port 3000 secara bawaan. Jalankan salah satunya dengan `PORT` atau `-p` yang berbeda, misalnya `npm run dev -- -p 3001` untuk front-end.

## Layanan yang Berjalan

| Layanan | Tautan |
|---|---|
| Backend (health check) | https://capstone-project-production-7c35c3f2.up.railway.app/api/v1/health |
| Dokumentasi API backend | https://capstoneproject-docs-site.vercel.app/ |
| Dashboard Streamlit | https://dashboard-capstone-project-y2dumclbvlzshjhnrrq5us.streamlit.app/ |
| API model forecasting (FastAPI) | https://forecasting-rf-model-production.up.railway.app/docs |
| API sistem rekomendasi | https://kriyatrack-a26cs288.azurewebsites.net/docs |

Untuk login ke aplikasi, akun demo diberikan melalui kanal terbatas. Kredensial tidak dicantumkan di repositori ini.

## Catatan

- **Data analitik dan forecasting adalah data sintetis** yang dirancang mengikuti karakteristik chiessewby. Hasilnya bersifat indikatif dan perlu dievaluasi ulang setelah transaksi nyata tersedia.
- **Pesanan di aplikasi** saat ini berisi data uji tim.
- **Pengujian** dilakukan manual. Belum ada pengujian otomatis.
- **Rahasia:** jangan memasukkan berkas `.env` atau `.env.local` ke repositori. Hanya `.env.example` yang boleh dibagikan.

## Tim A26-CS288

| Nama | ID | Bidang |
|---|---|---|
| Sultan Ahmad WR NST | FS304B6Y1682 | Full-Stack |
| Gilbert Finsen Zakaria Lian | DS269B6Y0676 | Data Science |
| Muhammad Fajriansyah | DS269B6Y1138 | Data Science |
| Farrel Ardan Awaly | AE528B6Y0578 | Next-Gen AI Engineer |
| Happy Ending Forever | AE889B6Y0716 | Next-Gen AI Engineer |
| Devon Falen Pasae | [ISI] | [ISI] |
