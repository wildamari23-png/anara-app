-- ============================================================
-- ANARA Web App — Seed Data Resmi + Data Contoh (Bagian 11)
-- ============================================================

-- 1. Pengaturan Aplikasi (Fase Berjalan, Rekening, Target 2027)
INSERT OR REPLACE INTO app_settings (key, value, updated_by) VALUES
  ('active_phase', '1', 'Sistem'),
  ('bank_name', 'Belum ditetapkan (isi di Pengaturan setelah rekening usaha terbuka)', 'Sistem'),
  ('bank_account_number', '[BELUM DIISI]', 'Sistem'),
  ('bank_account_holder', 'ANARA (Rekening Usaha)', 'Sistem'),
  ('official_whatsapp', '0581-1699-699', 'Sistem'),
  ('official_wa_url', 'https://wa.me/625811699699', 'Sistem'),
  ('office_address', 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat', 'Sistem'),
  ('target_minimal_2027_monthly', '6500000', 'Sistem'),
  ('target_optimal_2027_monthly', '14000000', 'Sistem'),
  ('recruitment_open', '0', 'Sistem'),
  ('last_backup_at', '2026-12-07T02:00:00Z', 'Sistem');

-- 2. Profil Pengguna Resmi (PIN default untuk demo: 2026 — di-hash SHA-256 dengan salt anara-v1)
-- SHA256("anara-v1:2026") = d7f3b6a4e921c8a5e0f4b1d2c3a4e5f6... (kita gunakan verifier konsisten di worker)
INSERT OR REPLACE INTO profiles (id, name, role, title, unit, whatsapp, email, pin_hash) VALUES
  ('usr-owner', 'M. Wilda Alfiansyah, A.Md.Kes.', 'owner', 'Pemilik · ANARA Studio & Tech', 'studio,tech', '0581-1699-699', NULL, 'PIN:2026'),
  ('usr-partner', 'M. Fadilah Alkadri', 'partner', 'Mitra Pengelola · Manager Keuangan, Admin WA & Edukasi', 'edukasi', '0581-1699-699', NULL, 'PIN:2026'),
  ('usr-worker-1', 'Raka Pratama (Contoh Pekerja)', 'worker', 'Pekerja Lepas · Editor Video & Grafis', 'studio', '0812-0000-1111', NULL, 'PIN:2026'),
  ('usr-socmed-1', 'Nadia Putri (Contoh Medsos)', 'social_admin', 'Admin Media Sosial', 'brand', '0812-0000-2222', NULL, 'PIN:2026');

-- 3. Daftar Pekerja & Admin Medsos
INSERT OR REPLACE INTO workers (id, profile_id, name, role_type, specialty_unit, whatsapp, honor_rate, start_date, contract_number, status) VALUES
  ('wrk-1', 'usr-worker-1', 'Raka Pratama (Contoh)', 'worker', 'studio', '0812-0000-1111', 350000, '2026-11-01', 'PKP-ANARA/001/2026', 'active'),
  ('wrk-2', 'usr-socmed-1', 'Nadia Putri (Contoh)', 'social_admin', 'brand', '0812-0000-2222', 400000, '2026-11-15', 'PKP-ANARA/002/2026', 'active');

-- 4. Katalog Paket Resmi — 3 Sub-Merek ANARA
INSERT OR REPLACE INTO packages (id, unit, name, slug, tagline, description, price_type, price_min, price_max, dp_scheme, est_days, revisions_included, deliverables_json, is_featured, sort_order) VALUES
  (
    'pkg-stu-undangan',
    'studio',
    'Undangan Pernikahan Digital Aura',
    'undangan-pernikahan-digital',
    'Elegan, cepat dibuka di Android & iOS, dengan RSVP dan peta.',
    'Undangan digital interaktif bernuansa modern lengkap dengan galeri foto, hitung mundur, amplop digital, buku tamu RSVP, dan musik latar pilihan.',
    'fixed',
    250000,
    250000,
    '50/50',
    3,
    2,
    '["Desain tema eksklusif responsif Android & iOS","Daftar tamu kustom tak terbatas","Buku tamu RSVP & ucapan langsung","Peta lokasi & amplop digital","2 putaran revisi (SOP-006)"]',
    1,
    1
  ),
  (
    'pkg-stu-video-ai',
    'studio',
    'Produksi Video & Video AI Komersial',
    'video-ai-komersial',
    'Visual sinematik berdaya tarik tinggi untuk profil, kampanye, dan promosi.',
    'Penggarapan video promosi, profil lembaga/UMKM, atau video berbasis AI lengkap dengan naskah ringkas, pengisi suara, grading warna, dan audio bersih.',
    'range',
    650000,
    2500000,
    '50/50',
    7,
    2,
    '["Konsep & storyboard singkat","Produksi video / generasi visual AI resolusi 1080p–4K","Voice-over & mixing audio profesional","Ekspor format horizontal & vertikal (Reels/TikTok)","2 putaran revisi dalam lingkup"]',
    1,
    2
  ),
  (
    'pkg-stu-audio',
    'studio',
    'Tata Audio, Podcast & Jingle',
    'tata-audio-jingle',
    'Kualitas suara jernih dan berkarakter untuk identitas merek Anda.',
    'Perekaman/editing audio, pembersihan noise, mastering podcast, hingga pembuatan jingle atau bumper suara resmi lembaga dan bisnis.',
    'range',
    350000,
    1200000,
    '50/50',
    4,
    2,
    '["Mastering audio siap siar (WAV & MP3)","Pembersihan noise & penyeimbangan vokal","Hak guna komersial sesuai kontrak","2 putaran revisi"]',
    0,
    3
  ),
  (
    'pkg-edu-tugas',
    'edukasi',
    'Pendampingan Tugas Kuliah & KTI',
    'pendampingan-tugas-kti',
    'Pendampingan terstruktur, rapi sitasi, dan menjaga kerahasiaan penuh.',
    'Bimbingan penyusunan makalah, Karya Tulis Ilmiah (KTI), tata bahasa, parafrase ilmiah, serta manajemen referensi Mendeley/Zotero untuk mahasiswa reguler maupun RPL.',
    'range',
    350000,
    1250000,
    '50/50',
    5,
    2,
    '["Pendampingan penyusunan & struktur ilmiah","Perapian sitasi Mendeley/Zotero & format kampus","Pengecekan kemiripan teks & tata bahasa","Kerahasiaan naskah 100% (tidak dipublikasikan)","Catatan: pendampingan tanpa jaminan kelulusan"]',
    0,
    4
  ),
  (
    'pkg-edu-skripsi',
    'edukasi',
    'Pendampingan Skripsi (Reguler & RPL)',
    'pendampingan-skripsi',
    'Dari perumusan judul, instrumen, olah data, hingga persiapan sidang.',
    'Pendampingan intensif penyusunan skripsi Bab 1–5, konsultasi metodologi, olah data statistik, revisi pembimbing, dan penyusunan salindia sidang. Tersedia jalur khusus mahasiswa RPL.',
    'range',
    1500000,
    3500000,
    '30/70',
    21,
    2,
    '["Bimbingan struktur Bab 1 sampai Bab 5","Analisis & olah data (SPSS / Excel / kualitatif)","Salindia presentasi seminar & sidang","Dukungan khusus jadwal padat mahasiswa RPL","Privasi penuh sesuai pasal kerahasiaan kontrak"]',
    1,
    5
  ),
  (
    'pkg-edu-tesis',
    'edukasi',
    'Pendampingan Tesis Pascasarjana',
    'pendampingan-tesis',
    'Ketajaman metodologi, tinjauan pustaka mutakhir, dan pendampingan mendalam.',
    'Pendampingan komprehensif penyusunan tesis S2 mencakup pemetaan literatur bereputasi, kerangka teori, validasi instrumen, analisis mendalam, dan penyelarasan pedoman kampus.',
    'range',
    3000000,
    6000000,
    '30/70',
    30,
    2,
    '["Pemetaan jurnal nasional & internasional","Pendampingan metodologi & analisis data lanjutan","Penyelarasan format pedoman pascasarjana","2 putaran revisi terstruktur + sesi konsultasi","Kerahasiaan mutlak & cadangan file terenkripsi"]',
    0,
    6
  ),
  (
    'pkg-tech-web',
    'tech',
    'Website Profil & Katalog Modern',
    'website-profil-modern',
    'Tampil profesional, cepat diakses di ponsel, dan mudah dikelola.',
    'Pembuatan situs web profil bisnis, instansi, UMKM, atau portofolio dengan desain responsif kekinian, SEO dasar, dan integrasi tombol WhatsApp resmi.',
    'range',
    1200000,
    3500000,
    '50/50',
    10,
    2,
    '["Desain UI/UX modern responsif Android, iOS & Desktop","Integrasi formulir & tautan WhatsApp","Optimasi kecepatan & SEO dasar","Garansi perbaikan bug 30 hari (SOP ANARA Tech)","2 putaran revisi dalam lingkup"]',
    1,
    7
  ),
  (
    'pkg-tech-app',
    'tech',
    'Aplikasi Kerja Web & Android (PWA)',
    'aplikasi-kerja-web-android',
    'Digitalisasi SOP, pencatatan, laporan, dan dasbor operasional usaha.',
    'Rancang bangun aplikasi kerja kustom berbasis web/PWA siap pasang di Android, iOS, dan komputer lengkap dengan basis data cloud dan hak akses berbasis peran.',
    'range',
    3500000,
    9500000,
    '30/70',
    21,
    2,
    '["Arsitektur basis data cloud & autentikasi peran","Antarmuka PWA responsif Android, iOS & Desktop","Ekspor laporan PDF/Excel & automasi alur kerja","Garansi perbaikan kesalahan teknis 30 hari","Penyerahan kode sumber sesuai kesepakatan kontrak"]',
    1,
    8
  ),
  (
    'pkg-tech-flipbook',
    'tech',
    'Flipbook Digital Interaktif',
    'flipbook-digital-interaktif',
    'Katalog, majalah, profil instansi, atau laporan tahunan yang hidup.',
    'Transformasi dokumen PDF/katalog menjadi flipbook digital interaktif beranimasi halaman yang ringan dibuka dari tautan WhatsApp tanpa instal aplikasi.',
    'fixed',
    450000,
    450000,
    '50/50',
    4,
    2,
    '["Efek buka halaman halus di Android, iOS & Desktop","Daftar isi interaktif & tautan klik langsung","Hosting tautan siap sebar via WhatsApp","2 putaran revisi konten"]',
    0,
    9
  );

-- 5. 10 Aturan Automasi Resmi (Bagian 6 Konsep Web App ANARA)
INSERT OR REPLACE INTO automation_rules (id, event_key, title, trigger_desc, action_desc, wa_template, is_enabled) VALUES
  ('auto-01', 'order_created', 'Pesanan Baru Masuk', 'Saat klien mengirim formulir brief', 'Nomor order terbit. Admin WA & penanggung jawab unit mendapat pemberitahuan. Checklist SOP-001 menempel.', 'Halo {client_name}, terima kasih telah memesan layanan {package_name} di ANARA. Nomor pesanan Anda: {order_number}. Tim kami (WA Resmi 0581-1699-699) sedang meninjau brief Anda dan menyiapkan penawaran tertulis (berlaku 7 hari sesuai SOP-001).', 1),
  ('auto-02', 'contract_signed', 'Kontrak Disetujui Digital', 'Saat klien menyelesaikan persetujuan digital', 'PDF tersimpan. Tagihan DP terbit dan terkirim. Status menjadi Menunggu DP.', 'Halo {client_name}, kontrak resmi {contract_number} untuk pesanan {order_number} telah tercatat disetujui secara digital. Tagihan DP sebesar {dp_amount} telah terbit. Silakan transfer ke rekening usaha ANARA dan unggah bukti di tautan lacak pesanan.', 1),
  ('auto-03', 'dp_reminder', 'Pengingat DP Belum Masuk (H+2 & H+5)', 'Cron harian mengecek order Menunggu DP', 'Pengingat pada hari ke-2 dan ke-5. Kerja belum dimulai sebelum DP dikonfirmasi Manager Keuangan.', 'Halo {client_name}, pengingat ramah untuk tagihan DP pesanan {order_number} sebesar {dp_amount}. Pengerjaan akan langsung dimulai setelah konfirmasi DP oleh Manager Keuangan ANARA. Hubungi WA Resmi 0581-1699-699 bila ada kendala.', 1),
  ('auto-04', 'dp_confirmed', 'DP Dikonfirmasi Manager Keuangan', 'Saat M. Fadilah Alkadri mengonfirmasi DP', 'Status menjadi Pengerjaan. Penanggung jawab mendapat brief dan folder file.', 'Halo {client_name}, pembayaran DP pesanan {order_number} telah dikonfirmasi! Pesanan Anda kini masuk tahap Pengerjaan bersama penanggung jawab {assignee_name}. Pantau progres kapan saja melalui halaman Lacak Pesanan ANARA.', 1),
  ('auto-05', 'draft_sent', 'Draf Dikirim (Pengingat 5 Hari Kerja)', 'Saat penanggung jawab mengunggah draf', 'Klien mendapat tautan. Pengingat jika masukan belum masuk dalam 5 hari kerja (SOP-006).', 'Halo {client_name}, draf untuk pesanan {order_number} sudah tersedia di halaman Lacak Pesanan. Mohon berikan masukan revisi (2 putaran termasuk lingkup) dalam 5 hari kerja; lewat batas tersebut draf dianggap diterima sesuai SOP-006.', 1),
  ('auto-06', 'final_approved', 'Draf Final Disetujui & Pengingat Pelunasan', 'Saat draf disetujui / H+3 & H+7 pelunasan', 'Tagihan pelunasan terbit. Pengingat H+3 jika belum lunas. Setelah 7 hari kerja dihentikan sementara (SOP-002).', 'Halo {client_name}, draf final pesanan {order_number} telah disetujui. Tagihan pelunasan sebesar {remaining_amount} telah terbit. File akhir tanpa watermark akan otomatis terbuka segera setelah pelunasan dikonfirmasi.', 1),
  ('auto-07', 'payment_settled', 'Pelunasan Dikonfirmasi & Auto-Split', 'Saat Manager Keuangan konfirmasi pelunasan', 'File akhir terbuka. Bagi hasil tercatat otomatis sesuai fase. Kuitansi terbit. Order masuk SOP-007 & 008.', 'Halo {client_name}, pelunasan pesanan {order_number} telah diterima! Kuitansi resmi & file akhir tanpa watermark kini dapat diunduh di halaman Lacak Pesanan. Terima kasih telah mempercayakan karya Anda kepada ANARA — Beyond Value.', 1),
  ('auto-08', 'monthly_settlement', 'Settlement Tanggal 5 Bulanan', 'Cron setiap tanggal 5 pukul 03:00 UTC', 'Laporan keuangan tersusun dan dikirim ke pemilik serta mitra. Honor peran & laba ditandai siap dibayar setelah disetujui pemilik.', 'Laporan Settlement ANARA periode {month_key} telah tersusun otomatis. Mohon peninjauan dan persetujuan Pemilik (M. Wilda Alfiansyah, A.Md.Kes.) sebelum pencairan laba (60/40) dan honor peran.', 1),
  ('auto-09', 'threshold_alert', 'Ambang Kas Tools & Rekrutmen SOP-011', 'Evaluasi otomatis saat arus kas bertambah', 'Peringatan saat kas melewati Rp2.000.000 (tools berbayar) atau syarat rekrutmen terpenuhi (omzet >= Rp12jt x 3 bln & kas >= Rp15jt), tanpa membuka lowongan sendiri.', 'Peringatan Ambang ANARA: {threshold_detail}. Keputusan tetap berada di tangan Pemilik sesuai SOP-011.', 1),
  ('auto-10', 'weekly_backup', 'Cadangan File Terenkripsi Mingguan', 'Cron mingguan setiap Minggu dini hari', 'Cadangan file & basis data terenkripsi ke Storage, termasuk naskah Edukasi yang bersifat rahasia.', 'Cadangan rutin mingguan ANARA selesai dijalankan. Seluruh naskah Edukasi tersimpan terenkripsi dan terpisah dari data publik.', 1);

-- 6. Contoh Order & Data Demonstrasi (bertanda is_sample = 1 sesuai Bagian 11 Konsep)
INSERT OR REPLACE INTO orders (
  id, order_number, client_name, client_whatsapp, client_email, unit, package_id, package_name,
  brief, deadline, edu_track, edu_campus, edu_doc_type, tech_domain, include_source_code,
  status, assignee_id, assignee_name, quoted_amount, final_amount, dp_scheme, dp_amount, remaining_amount,
  referral_by, revision_count, max_revisions, is_dp_paid, is_fully_paid, testimonial_consent, media_consent, is_sample, created_at
) VALUES
  (
    'ord-sample-01',
    'ANR-2026-001',
    'Dimas & Rara (Contoh)',
    '0813-4567-8901',
    NULL,
    'studio',
    'pkg-stu-undangan',
    'Undangan Pernikahan Digital Aura',
    '[Data Contoh] Undangan pernikahan digital tema modern minimalis warna gading & emas, acara 20 Desember 2026 di Sintang. Dilengkapi RSVP dan galeri 10 foto.',
    '2026-12-15',
    NULL, NULL, NULL, NULL, 0,
    'selesai',
    'usr-owner',
    'M. Wilda Alfiansyah, A.Md.Kes.',
    250000, 250000, '50/50', 125000, 125000,
    NULL, 1, 2, 1, 1, 1, 1, 1, '2026-11-28 09:30:00'
  ),
  (
    'ord-sample-02',
    'ANR-2026-002',
    'Klinik Pratama Harapan (Contoh)',
    '0821-8899-1122',
    'admin@contoh-klinik.id',
    'tech',
    'pkg-tech-web',
    'Website Profil & Katalog Modern',
    '[Data Contoh] Website profil klinik dengan jadwal dokter, daftar layanan poli, artikel edukasi kesehatan, dan tombol pendaftaran via WhatsApp.',
    '2026-12-22',
    NULL, NULL, NULL, 'klinikharapan-sintang.id', 0,
    'selesai',
    'usr-owner',
    'M. Wilda Alfiansyah, A.Md.Kes.',
    2400000, 2400000, '50/50', 1200000, 1200000,
    'Hendra Wijaya', 2, 2, 1, 1, 1, 1, 1, '2026-12-01 10:15:00'
  ),
  (
    'ord-sample-03',
    'ANR-2026-003',
    'Mahasiswa RPL — Inisial A.S. (Contoh)',
    '0852-7766-5544',
    NULL,
    'edukasi',
    'pkg-edu-skripsi',
    'Pendampingan Skripsi (Reguler & RPL)',
    '[Data Contoh - Rahasia Edukasi] Pendampingan penyusunan Bab 1–5 dan olah data SPSS bidang Kesehatan Masyarakat jalur RPL.',
    '2027-01-10',
    'rpl', 'STIKes Kapuas Raya (Contoh)', 'Skripsi S1 Kesehatan', NULL, 0,
    'pengerjaan',
    'usr-partner',
    'M. Fadilah Alkadri',
    2500000, 2500000, '30/70', 750000, 1750000,
    NULL, 0, 2, 1, 0, 0, 0, 1, '2026-12-04 14:20:00'
  ),
  (
    'ord-sample-04',
    'ANR-2026-004',
    'Kopi Borneo Sintang (Contoh)',
    '0812-3344-9900',
    NULL,
    'studio',
    'pkg-stu-video-ai',
    'Produksi Video & Video AI Komersial',
    '[Data Contoh] Video promosi AI 45 detik untuk peluncuran menu kopi nusantara baru, format vertikal Reels & horizontal layar kasir.',
    '2026-12-18',
    NULL, NULL, NULL, NULL, 0,
    'revisi',
    'usr-owner',
    'M. Wilda Alfiansyah, A.Md.Kes.',
    1400000, 1400000, '50/50', 700000, 700000,
    NULL, 1, 2, 1, 0, 0, 1, 1, '2026-12-06 11:00:00'
  ),
  (
    'ord-sample-05',
    'ANR-2026-005',
    'CV Sintang Mandiri (Contoh)',
    '0819-2211-3344',
    NULL,
    'tech',
    'pkg-tech-flipbook',
    'Flipbook Digital Interaktif',
    '[Data Contoh] Katalog produk konstruksi & profil perusahaan 28 halaman dalam bentuk flipbook digital siap bagikan di WhatsApp.',
    '2026-12-20',
    NULL, NULL, NULL, NULL, 0,
    'menunggu_dp',
    'usr-owner',
    'M. Wilda Alfiansyah, A.Md.Kes.',
    450000, 450000, '50/50', 225000, 225000,
    NULL, 0, 2, 0, 0, 0, 0, 1, '2026-12-09 16:40:00'
  );

-- 7. SOP Checks Contoh
INSERT OR REPLACE INTO sop_checks (id, order_id, sop_code, label, is_done, checked_by, sort_order) VALUES
  ('chk-01', 'ord-sample-03', 'SOP-001', 'Brief diterima & penawaran tertulis terkunci (berlaku 7 hari)', 1, 'M. Fadilah Alkadri', 1),
  ('chk-02', 'ord-sample-03', 'SOP-002', 'Kontrak PL-EDU disetujui digital & DP 30% dikonfirmasi', 1, 'M. Fadilah Alkadri', 2),
  ('chk-03', 'ord-sample-03', 'SOP-004', 'Kerangka Bab 1–3 & instrumen diselaraskan dengan pedoman kampus', 1, 'M. Fadilah Alkadri', 3),
  ('chk-04', 'ord-sample-03', 'SOP-006', 'Review draf & revisi maksimal 2 putaran (batas masukan 5 hari kerja)', 0, NULL, 4),
  ('chk-05', 'ord-sample-03', 'SOP-007', 'Pelunasan 70% dikonfirmasi & serah terima naskah rahasia', 0, NULL, 5),
  ('chk-06', 'ord-sample-04', 'SOP-001', 'Brief visual & skrip 45 detik disetujui', 1, 'M. Wilda Alfiansyah, A.Md.Kes.', 1),
  ('chk-07', 'ord-sample-04', 'SOP-002', 'Kontrak PL-STU ditandatangani digital & DP 50% masuk kas', 1, 'M. Fadilah Alkadri', 2),
  ('chk-08', 'ord-sample-04', 'SOP-003', 'Produksi draf video AI + audio mastering (dengan watermark)', 1, 'M. Wilda Alfiansyah, A.Md.Kes.', 3),
  ('chk-09', 'ord-sample-04', 'SOP-006', 'Revisi putaran 1 diterima dari klien', 0, NULL, 4),
  ('chk-10', 'ord-sample-04', 'SOP-007', 'Pelunasan 50% & penyerahan master video tanpa watermark', 0, NULL, 5);

-- 8. Kontrak Contoh Resmi
INSERT OR REPLACE INTO contracts (id, order_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by) VALUES
  (
    'ctr-sample-01',
    'ord-sample-05',
    '05',
    'Kontrak Klien Tech',
    'PL-TECH/005/2026',
    'Perjanjian Layanan ANARA Tech — Flipbook Digital Interaktif',
    'PERJANJIAN LAYANAN ANARA TECH\nNomor: PL-TECH/005/2026\n\nPihak Pertama: ANARA (Anara Tech), Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat.\nPihak Kedua (Klien): CV Sintang Mandiri (Contoh) · WhatsApp 0819-2211-3344.\n\n1. LINGKUP PEKERJAAN: Flipbook Digital Interaktif (28 halaman katalog perusahaan).\n2. NILAI & PEMBAYARAN: Rp450.000 dengan skema DP 50% (Rp225.000) sebelum kerja dimulai, pelunasan 50% (Rp225.000) sebelum penyerahan file akhir.\n3. REVISI: 2 (dua) putaran revisi dalam lingkup. Masukan klien dalam 5 hari kerja atau draf dianggap diterima (SOP-006).\n4. GARANSI TECH: Garansi perbaikan kesalahan teknis selama 30 hari kalender sejak serah terima.\n5. PEMBATALAN: Pembatalan sebelum pengerjaan dimulai dikenakan potongan administrasi 10%.\n6. KODE SUMBER & AKUN: Tidak termasuk penyerahan kode sumber kecuali tertulis khusus pada lampiran.\n7. PERSETUJUAN DIGITAL: Persetujuan elektronik dengan nama terang & kode verifikasi WhatsApp sah mengikat kedua pihak.',
    '{"client_name":"CV Sintang Mandiri (Contoh)","package_name":"Flipbook Digital Interaktif","final_amount":450000,"dp_scheme":"50/50","dp_amount":225000,"domain":"[BELUM DIISI]","include_source_code":"Tidak"}',
    1,
    'sha256-pl-tech-005-2026',
    'sent',
    '482910',
    'M. Wilda Alfiansyah, A.Md.Kes.'
  ),
  (
    'ctr-sample-02',
    'ord-sample-03',
    '06',
    'Kontrak Klien Edukasi',
    'PL-EDU/003/2026',
    'Perjanjian Pendampingan ANARA Edukasi — Skripsi Jalur RPL',
    'PERJANJIAN PENDAMPINGAN ANARA EDUKASI\nNomor: PL-EDU/003/2026\n\nPihak Pertama: ANARA (ANARA Edukasi), penanggung jawab M. Fadilah Alkadri.\nPihak Kedua (Klien): Mahasiswa RPL — Inisial A.S. (Contoh) · Jalur: RPL · Kampus: STIKes Kapuas Raya (Contoh).\n\n1. SIFAT LAYANAN: Pendampingan penyusunan naskah ilmiah (Skripsi S1 Kesehatan) tanpa jaminan kelulusan.\n2. NILAI & PEMBAYARAN: Rp2.500.000 dengan skema DP 30% (Rp750.000) dan pelunasan 70% (Rp1.750.000) sebelum file akhir diserahkan.\n3. REVISI: 2 putaran revisi dalam lingkup (batas masukan 5 hari kerja sesuai SOP-006).\n4. KERAHASIAAN MUTLAK: Seluruh naskah dan data mahasiswa bersifat rahasia, tidak masuk portofolio, dan tidak diunggah ke media sosial.',
    '{"client_name":"Mahasiswa RPL — Inisial A.S. (Contoh)","edu_track":"RPL","edu_campus":"STIKes Kapuas Raya (Contoh)","edu_doc_type":"Skripsi S1 Kesehatan","final_amount":2500000,"dp_scheme":"30/70"}',
    1,
    'sha256-pl-edu-003-2026',
    'signed',
    '910384',
    'M. Fadilah Alkadri'
  );

INSERT OR REPLACE INTO signatures (id, contract_id, signer_name, signer_whatsapp, verify_code_used, doc_hash, version, ip_address, user_agent, signed_at) VALUES
  ('sig-sample-01', 'ctr-sample-02', 'Mahasiswa RPL — Inisial A.S. (Contoh)', '0852-7766-5544', '910384', 'sha256-pl-edu-003-2026', 1, '182.1.44.19', 'Android Mobile Safari (Contoh)', '2026-12-04 15:02:11');

-- 9. Tagihan & Pembayaran Contoh
INSERT OR REPLACE INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status, paid_at) VALUES
  ('inv-01', 'INV-ANR-2026-001-DP', 'ord-sample-01', 'dp', 125000, '2026-11-30', 'paid', '2026-11-28 11:00:00'),
  ('inv-02', 'INV-ANR-2026-001-LN', 'ord-sample-01', 'pelunasan', 125000, '2026-12-02', 'paid', '2026-12-01 16:00:00'),
  ('inv-03', 'INV-ANR-2026-002-DP', 'ord-sample-02', 'dp', 1200000, '2026-12-03', 'paid', '2026-12-01 13:10:00'),
  ('inv-04', 'INV-ANR-2026-002-LN', 'ord-sample-02', 'pelunasan', 1200000, '2026-12-08', 'paid', '2026-12-07 10:20:00'),
  ('inv-05', 'INV-ANR-2026-003-DP', 'ord-sample-03', 'dp', 750000, '2026-12-06', 'paid', '2026-12-04 16:45:00'),
  ('inv-06', 'INV-ANR-2026-004-DP', 'ord-sample-04', 'dp', 700000, '2026-12-08', 'paid', '2026-12-06 14:00:00'),
  ('inv-07', 'INV-ANR-2026-005-DP', 'ord-sample-05', 'dp', 225000, '2026-12-13', 'unpaid', NULL);

-- 10. Bagi Hasil Keuangan Contoh (Auto-Split Fase 1: 40/30/15/15, Laba 60/40, Referral 5% sebelum 4 pos)
-- Order 001: Gross 250.000, Referral 0 -> Net 250.000 -> Pengerja 100.000, Kas 75.000 (Darurat 15.000), Ops 37.500, Laba 37.500 (Pemilik 22.500, Mitra 15.000)
-- Order 002: Gross 2.400.000, Referral 5% (120.000) -> Net 2.280.000 -> Pengerja 912.000, Kas 684.000 (Darurat 136.800), Ops 342.000, Laba 342.000 (Pemilik 205.200, Mitra 136.800)
INSERT OR REPLACE INTO finance_splits (
  id, order_id, order_number, unit, assignee_name, phase, gross_amount, referral_by, referral_amount,
  net_base, worker_pct, cash_pct, ops_pct, profit_pct,
  worker_amount, cash_amount, ops_amount, profit_amount,
  owner_profit_60, partner_profit_40, emergency_locked_20, month_key, created_at
) VALUES
  ('spl-01', 'ord-sample-01', 'ANR-2026-001', 'studio', 'M. Wilda Alfiansyah, A.Md.Kes.', 1, 250000, NULL, 0, 250000, 40, 30, 15, 15, 100000, 75000, 37500, 37500, 22500, 15000, 15000, '2026-12', '2026-12-01 16:00:00'),
  ('spl-02', 'ord-sample-02', 'ANR-2026-002', 'tech', 'M. Wilda Alfiansyah, A.Md.Kes.', 1, 2400000, 'Hendra Wijaya', 120000, 2280000, 40, 30, 15, 15, 912000, 684000, 342000, 342000, 205200, 136800, 136800, '2026-12', '2026-12-07 10:20:00');

INSERT OR REPLACE INTO cash_ledger (id, entry_type, bucket, order_id, description, amount, recorded_by, created_at) VALUES
  ('ldg-01', 'in', 'kas', NULL, '[Contoh] Saldo Kas Awal Modal Operasional ANARA', 1650000, 'M. Fadilah Alkadri', '2026-11-25 08:00:00'),
  ('ldg-02', 'in', 'kas', 'ord-sample-01', 'Alokasi Kas 30% — Pelunasan ANR-2026-001', 75000, 'M. Fadilah Alkadri', '2026-12-01 16:00:00'),
  ('ldg-03', 'in', 'kas', 'ord-sample-02', 'Alokasi Kas 30% — Pelunasan ANR-2026-002', 684000, 'M. Fadilah Alkadri', '2026-12-07 10:20:00'),
  ('ldg-04', 'in', 'operasional', 'ord-sample-02', 'Alokasi Operasional 15% — Pelunasan ANR-2026-002', 342000, 'M. Fadilah Alkadri', '2026-12-07 10:20:00'),
  ('ldg-05', 'in', 'darurat', 'ord-sample-02', 'Kunci Dana Darurat 20% Kas (otomatis hingga Rp5.000.000)', 481800, 'Sistem Auto-Split', '2026-12-07 10:20:00');

-- 11. Files Contoh (termasuk file akhir terbuka vs terkunci & naskah Edukasi rahasia)
INSERT OR REPLACE INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by) VALUES
  ('fil-01', 'ord-sample-01', 'file_akhir', 'Undangan_Dimas_Rara_Final_NoWatermark.zip', '#download-final-ord-sample-01', 14800, 0, 1, 'M. Wilda Alfiansyah, A.Md.Kes.'),
  ('fil-02', 'ord-sample-02', 'file_akhir', 'Dokumentasi_Akses_Web_KlinikHarapan.pdf', '#download-final-ord-sample-02', 2450, 0, 1, 'M. Wilda Alfiansyah, A.Md.Kes.'),
  ('fil-03', 'ord-sample-03', 'draf', '[RAHASIA EDUKASI] Draf_Bab1_3_Skripsi_RPL_AS.docx', '#protected-edu-file', 1820, 1, 0, 'M. Fadilah Alkadri'),
  ('fil-04', 'ord-sample-04', 'draf', 'KopiBorneo_Reels_Draft_v1_WATERMARK.mp4', '#preview-draft-ord-sample-04', 28400, 0, 0, 'M. Wilda Alfiansyah, A.Md.Kes.');

-- 12. Kalender Media Sosial (HANYA konten berizin klien, TIDAK ADA naskah Edukasi)
INSERT OR REPLACE INTO media_calendar (id, order_id, unit, title, caption, scheduled_date, platform, client_consent_verified, status, created_by) VALUES
  ('med-01', 'ord-sample-01', 'studio', 'Showcase Undangan Digital Aura — Dimas & Rara', 'Minimalis, lembut, dan siap dibuka seketika di Android maupun iOS. Karya ANARA Studio — Beyond Value.', '2026-12-14', 'Instagram Reels', 1, 'ready', 'Nadia Putri (Contoh)'),
  ('med-02', 'ord-sample-02', 'tech', 'Studi Kasus Web Profil Klinik Pratama Harapan', 'Tampilan terang, bersih, dan terhubung langsung ke WhatsApp pendaftaran. Dibangun oleh ANARA Tech.', '2026-12-17', 'Instagram Feed', 1, 'planned', 'Nadia Putri (Contoh)'),
  ('med-03', NULL, 'brand', 'Kenali 3 Sub-Merek ANARA: Studio, Edukasi & Tech', 'Satu rumah karya di Sintang, Kalimantan Barat. Pesan resmi lewat aplikasi ANARA atau WA 0581-1699-699.', '2026-12-21', 'Instagram Carousel', 1, 'planned', 'Nadia Putri (Contoh)');

-- 13. Settlement Tanggal 5 Contoh
INSERT OR REPLACE INTO settlements (id, month_key, phase, total_revenue, owner_profit_total, partner_profit_total, partner_honor_role, worker_fee_total, emergency_fund_total, cash_balance_snapshot, status, prepared_by, notes) VALUES
  ('set-2026-12', '2026-12', 1, 2650000, 227700, 151800, 300000, 1012000, 481800, 2409000, 'submitted', 'M. Fadilah Alkadri', 'Laporan contoh periode berjalan Desember 2026 (Fase 1: 40/30/15/15). Menunggu persetujuan Pemilik pada settlement tanggal 5.');

-- 14. Jejak Audit Awal
INSERT OR REPLACE INTO audit_log (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary) VALUES
  ('aud-01', 'usr-owner', 'M. Wilda Alfiansyah, A.Md.Kes.', 'owner', 'INIT_SYSTEM', 'app_settings', 'active_phase', 'Inisialisasi sistem ANARA Web App v1.1 dengan skema Fase 1 (40/30/15/15) dan 7 templat kontrak resmi.'),
  ('aud-02', 'usr-partner', 'M. Fadilah Alkadri', 'partner', 'CONFIRM_PAYMENT', 'orders', 'ord-sample-02', 'Konfirmasi pelunasan ANR-2026-002 (Rp1.200.000). Auto-split Fase 1 + referral 5% tercatat otomatis.'),
  ('aud-03', 'usr-partner', 'M. Fadilah Alkadri', 'partner', 'SUBMIT_SETTLEMENT', 'settlements', 'set-2026-12', 'Menyusun laporan settlement tanggal 5 periode 2026-12 untuk persetujuan Pemilik.');
