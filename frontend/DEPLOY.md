# Deploy (Vercel)

## Ringkasan
Project ini adalah Next.js app (`next build` sudah lulus).  
Untuk demo saat ini:
- **Form publik**: tetap terhubung ke backend/database (sesuai konfigurasi env)
- **Fitur Batch (dashboard)**: mode lokal (localStorage, hanya di browser yang sama)

## 1. Siapkan Environment Variables
Set di Vercel Project Settings -> Environment Variables (samakan dengan kebutuhan project):

- `KRIYATRACK_API_BASE_URL` = URL backend KriyaTrack
- `KRIYATRACK_API_KEY` = API key backend (jika dipakai)

Referensi: lihat `.env.example`.

## 2. Deploy ke Vercel
### Opsi A (disarankan): Git Integration
1. Push repo ke GitHub/GitLab/Bitbucket
2. Import project di Vercel
3. Framework preset: **Next.js** (otomatis terdeteksi)
4. Pastikan env vars sudah diisi
5. Deploy

### Opsi B: Vercel CLI
```bash
npm i -g vercel
vercel
```

## 3. Build Settings (default Next.js)
- Install Command: `npm install`
- Build Command: `npm run build`
- Output: default Next.js (jangan override)

## 4. Smoke Test Setelah Deploy
Cek cepat:
1. Buka `/login` dan login
2. Buka `/dashboard`
3. Buka `/batch` (fitur batch dashboard lokal)
4. Buka `/form` (form publik)
5. Submit form publik dan pastikan data masuk database

## Catatan Penting
- Batch yang dibuat di dashboard saat ini **tidak publik lintas perangkat** karena disimpan di `localStorage` browser.
- Data pelanggan/order dari form publik tetap masuk database (sesuai backend yang dikonfigurasi).
