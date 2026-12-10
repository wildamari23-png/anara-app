# ANARA Web App — Beyond Value

Aplikasi pemesanan, kontrak digital, keuangan bagi hasil, dan automasi kerja resmi **ANARA** (**ANARA Studio**, **ANARA Edukasi**, **ANARA Tech**) yang dibangun sesuai **Konsep Web App ANARA v1.1** dan **Pedoman Identitas Visual ANARA v1.0**.

- **Penyusun:** ANARA (Anara Tech)
- **Pemilik:** M. Wilda Alfiansyah, A.Md.Kes.
- **Mitra Pengelola:** M. Fadilah Alkadri
- **Alamat:** Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat
- **WhatsApp Resmi:** `0581-1699-699` ([wa.me/625811699699](https://wa.me/625811699699))

---

## Fitur Utama

1. **Katalog Publik & Pemesanan (SOP-ANARA-001 s.d. 011)**
   - Tiga sub-merek resmi (**ANARA Studio**, **ANARA Edukasi**, **ANARA Tech**) memakai aset logo vektor resmi dan palet warna Aura (`#7C3AED → #1FA2FF`, `#0F9D76`, `#C6A15B`, `#0A0A0B`, `#F7F7F5`).
   - Formulir brief lengkap (termasuk jalur **Reguler / RPL** & privasi naskah untuk ANARA Edukasi, serta domain/kode sumber untuk ANARA Tech).
   - Penerbitan nomor order otomatis, checklist SOP, draft kontrak otomatis, dan tombol kirim langsung ke WhatsApp Resmi `0581-1699-699`.
2. **Lacak Pesanan & Persetujuan Digital**
   - Pelacakan 8 tahap SOP secara real-time.
   - Persetujuan kontrak elektronik (nama terang + kode konfirmasi WhatsApp + pencatatan waktu, versi dokumen, hash, dan alamat IP).
   - Unggah bukti transfer DP/pelunasan & proteksi **file akhir hanya terbuka setelah pelunasan dikonfirmasi**.
3. **Dasbor Internal & Papan Kerja (RBAC Ketat di Server)**
   - **Pemilik** (`M. Wilda Alfiansyah, A.Md.Kes.`): seluruh modul, harga resmi, fase, persetujuan settlement tanggal 5, order Studio & Tech (tidak memegang kas harian).
   - **Mitra Pengelola / Manager Keuangan** (`M. Fadilah Alkadri`): kas, konfirmasi pembayaran DP & pelunasan (memicu **Auto-Split**), Admin WA, order Edukasi, laporan tanggal 5.
   - **Pekerja Lepas / Honorer**: hanya order yang ditugaskan, unggah file, dan checklist SOP.
   - **Admin Media Sosial**: kalender unggahan konten berizin klien saja (naskah ANARA Edukasi terblokir mutlak).
4. **Generator 7 Templat Kontrak Resmi Berkop Aura**
   - `01` PKS-ANARA (Mitra), `02` PKP-ANARA (Pekerja & Admin Medsos), `03` PL-ANARA (Umum), `04` PL-STU (Studio), `05` PL-TECH (Tech), `06` PL-EDU (Edukasi), `07` Syarat & Ketentuan 1 Halaman — siap cetak/simpan PDF.
5. **Keuangan, Kalkulator Bagi Hasil & Settlement Tanggal 5**
   - Fase 1 (`40/30/15/15`, Honor Mitra Rp300rb), Fase 2 (`45/15/15/25`, Honor Rp500rb), Fase 3 (`50/10/15/25`, Honor Rp750rb).
   - Referral 5% dihitung sebelum empat pos; Laba 60% Pemilik / 40% Mitra; Dana Darurat 20% kas terkunci otomatis hingga Rp5.000.000.
   - Pemantauan ambang belanja tools berbayar (`Kas > Rp2.000.000`) dan ambang rekrutmen SOP-011 (`Omzet >= Rp12.000.000` x 3 bulan & `Kas >= Rp15.000.000`).
6. **PWA Support Penuh Android & iOS**
   - Safe-area notch iOS (`viewport-fit=cover`, `apple-mobile-web-app-capable`), manifest Android/Chrome, service worker offline shell, floating bottom tab bar mobile, dan animasi halus Framer Motion.

---

## Arsitektur Teknis (100% Gratis — GitHub + Cloudflare Free)

- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 + Framer Motion (PWA Android/iOS/Desktop)
- **Backend API & Cron Automasi:** Cloudflare Workers + Hono
- **Database:** **Cloudflare D1 (SQLite Serverless Gratis)** — 19 tabel lengkap (`migrations/0001_initial_schema.sql`)
- **CI/CD:** GitHub Actions (`.github/workflows/deploy-cloudflare.yml` & `deploy-pages.yml`)

---

## Menjalankan Lokal

```bash
npm install
npm run db:migrate:local
npm run dev
```

Buka `http://localhost:5173`.  
**PIN uji coba bawaan akun internal:** `2026`.

---

## Deploy ke Cloudflare Workers + Cloudflare D1 Gratis

### Cara 1: Otomatis via GitHub Actions (Disarankan)
Tambahkan 2 secret di **GitHub Repository → Settings → Secrets and variables → Actions**:
1. `CLOUDFLARE_API_TOKEN` (Token dengan izin *Workers Scripts: Edit* dan *D1: Edit*)
2. `CLOUDFLARE_ACCOUNT_ID` (Account ID dari dasbor Cloudflare Anda)

Setiap push ke `main` akan otomatis membuat/migrasi database `anara-db` (Cloudflare D1) dan men-deploy ke URL **`https://anara-app.<subdomain-anda>.workers.dev`**!

### Cara 2: Langsung dari Terminal
```bash
npx wrangler login
npx wrangler d1 create anara-db
# Salin database_id hasil perintah di atas ke wrangler.jsonc
npm run db:migrate:remote
npm run cf:deploy
```
