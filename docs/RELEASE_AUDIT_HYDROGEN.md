LAPORAN AUDIT END-TO-END SIPASD (RELEASE HYDROGEN)
Sistem Informasi Pengelolaan Arsip Persuratan dan Disposisi
Dinas Kepemudaan dan Olahraga Provinsi Kalimantan Selatan
Target Rilis: sipasd.my.id
Tanggal Audit: 30 November 2026
Auditor: Dhani078

================================================================================
1. RINGKASAN EKSEKUTIF
================================================================================

Status Gerbang Kualitas (Quality Gates):
- Gerbang 1 (Linting): LULUS (0 error, 0 warning; peringatan deprecasi next lint Next.js 16 tercatat)
- Gerbang 2 (Typecheck): LULUS (tsc --noEmit bersih 0 error)
- Gerbang 3 (System Verification Test): LULUS (6/6 modul pengujian sistem lolos 100%)
- Gerbang 4 (Production Build): LULUS (Next.js 15.5.29 build sukses 13.5s, 15 route statis/dinamis, 0 error)
- Gerbang 5 (Live Chrome E2E Master Audit): LULUS (11/11 suite UI lolos, 6/6 suite API lolos, 0 console error)
- Gerbang 6 (Live Chrome E2E Intern Roles): LULUS (Isolasi peran magang_masuk dan magang_keluar 100% terverifikasi)
- Gerbang 7 (Live Chrome E2E Print & PDF): LULUS (Aturan @media print A4 landscape dan streaming PDF lolos 100%)
- Gerbang 8 (Live Chrome E2E Table Structure): LULUS (Struktur kolom agenda dan disposisi 100% terverifikasi)

Ringkasan Temuan:
- P0 (Blocker Rilis): 0 Temuan
- P1 (Tinggi / Risiko Keamanan & Fungsional): 2 Temuan
- P2 (Sedang / UX, Edge Case & Skalabilitas): 5 Temuan
- P3 (Rendah / Hygiene & Polish): 3 Temuan

Status Kelayakan Rilis:
LAYAK RILIS DENGAN SYARAT (CONDITIONAL PASS).
Aplikasi aman untuk dirilis ke sipasd.my.id setelah memastikan konfigurasi lingkungan produksi mematikan ALLOW_DEMO_LOGIN dan menyesuaikan hak akses endpoint laporan eksekutif.


================================================================================
2. DAFTAR TEMUAN TERSTRUKTUR
================================================================================

TEMUAN TINGKAT P1 (HIGH - RISIKO KEAMANAN, DATA, ATAU FUNGSIONAL)
--------------------------------------------------------------------------------

[AUD-01] [P1] Potensi Bypass Otentikasi Password via Parameter isQuickLogin
- Lokasi: src/app/api/auth/login/route.ts:24-27, 58
- Cuplikan Kode:
  const isQuick = Boolean(body.isQuickLogin && process.env.ALLOW_DEMO_LOGIN === 'true');
  async function verifyPassword(pwd: string, isQuick: boolean, user: UserAuthRow | null): Promise<boolean> {
    if (isQuick) return Boolean(user?.is_active);
    const targetHash = user?.password_hash || DUMMY_HASH;
    return bcrypt.compare(pwd, targetHash);
  }
- Bukti Nyata:
  Jika variabel lingkungan ALLOW_DEMO_LOGIN disetel bernilai 'true' pada server hosting produksi, permintaan HTTP POST ke /api/auth/login dengan payload {"username": "admin", "isQuickLogin": true} akan langsung menerbitkan token sesi JWT tanpa memverifikasi password bcrypt.
- Dampak di Produksi:
  Siapa pun di internet dapat masuk sebagai Super Admin, Kadispora, atau akun mana pun tanpa mengetahui password akun bersangkutan apabila konfigurasi lingkungan produksi lupa diubah menjadi false.
- Rekomendasi Perbaikan:
  1. Tambahkan pengaman ganda berbasis lingkungan di route.ts:
     const isQuick = Boolean(body.isQuickLogin && process.env.ALLOW_DEMO_LOGIN === 'true' && process.env.NODE_ENV !== 'production');
  2. Pastikan variabel ALLOW_DEMO_LOGIN disetel 'false' atau dihapus seluruhnya pada konfigurasi environment produksi sipasd.my.id.


[AUD-02] [P1] Hak Akses Pusat Laporan Eksekutif Terkunci Keras Hanya pada Username developer
- Lokasi: src/app/api/reports/route.ts:15-17 dan src/components/Sidebar.tsx:23, 47
- Cuplikan Kode:
  // src/app/api/reports/route.ts
  if (session.username !== 'developer') {
    return NextResponse.json({ error: 'Forbidden: Khusus Akun Developer' }, { status: 403 });
  }
  // src/components/Sidebar.tsx
  const isDeveloper = user.username === 'developer' || user.label === 'Developer';
  if (id === 'reports' && !isDeveloper) return false;
- Bukti Nyata:
  Saat pengguna masuk sebagai Kepala Dinas (username: kadis, peran: PIMPINAN) atau Administrator IT (username: admin, peran: SUPER_ADMIN), menu Pusat Laporan Eksekutif disembunyikan dari sidebar. Jika pengguna mengakses URL /laporan secara langsung, API mengembalikan status HTTP 403 Forbidden.
- Dampak di Produksi:
  Pimpinan dinas (Kadispora) dan Super Admin dinas tidak dapat melihat atau mencetak 6 laporan eksekutif resmi (Buku Agenda Masuk, Buku Agenda Keluar, Rekap Disposisi Bidang, Monitoring Kepatuhan, Rekap Volume Klasifikasi, dan Audit Trail). Padahal laporan ini adalah fungsi inti pertanggungjawaban kedinasan.
- Rekomendasi Perbaikan:
  1. Perluas otorisasi endpoint /api/reports menjadi:
     const allowedRoles = ['SUPER_ADMIN', 'PIMPINAN'];
     if (!allowedRoles.includes(session.role) && session.username !== 'developer') {
       return NextResponse.json({ error: 'Akses ditolak. Khusus Pimpinan dan Administrator.' }, { status: 403 });
     }
  2. Sesuaikan logika visibilitas navigasi pada Sidebar.tsx agar peran PIMPINAN dan SUPER_ADMIN dapat mengakses menu laporan.



TEMUAN TINGKAT P2 (MEDIUM - UX, EDGE CASE, DAN SKALABILITAS)
--------------------------------------------------------------------------------

[AUD-03] [P2] Potensi Kebocoran Informasi Pesan Error Internal Database pada Respons HTTP 500
- Lokasi: src/app/api/audit/route.ts:44-45, src/app/api/reports/route.ts:76-77, src/app/api/letters/route.ts:78, 136, 184
- Cuplikan Kode:
  // src/app/api/audit/route.ts
  const details = error instanceof Error ? error.message : 'Unknown error';
  return NextResponse.json({ error: 'Gagal memuat jejak audit', details }, { status: 500 });
  // src/app/api/reports/route.ts
  const errorMsg = err instanceof Error ? err.message : String(err);
  return NextResponse.json({ error: errorMsg }, { status: 500 });
- Bukti Nyata:
  Jika terjadi kegagalan koneksi TiDB, timeout pool, atau kesalahan sintaks query, error.message mentah langsung disertakan dalam payload JSON respons client.
- Dampak di Produksi:
  Dapat membocorkan struktur tabel internal, nama kolom, host database, atau rincian driver mysql2 ke pihak luar.
- Rekomendasi Perbaikan:
  Catat error mentah ke console server menggunakan console.error, tetapi kirimkan pesan generik ke client saat NODE_ENV === 'production', misalnya: 'Terjadi kesalahan sistem internal pada layanan basis data'.


[AUD-04] [P2] Asimetri RBAC Pencatatan Ekspedisi Surat Keluar oleh Akun Magang Surat Masuk
- Lokasi: src/app/api/expedition/route.ts:56-58
- Cuplikan Kode:
  if (session.role !== 'SUPER_ADMIN' && session.role !== 'PETUGAS_ARSIP') {
    return NextResponse.json({ success: false, message: 'Akses ditolak. Peran tidak memiliki izin mencatat ekspedisi.' }, { status: 403 });
  }
- Bukti Nyata:
  Akun magang_masuk memiliki peran PETUGAS_ARSIP. Pada endpoint /api/letters, akun magang_masuk secara ketat dilarang menambah, mengubah, atau menghapus surat keluar (HTTP 403). Namun pada endpoint /api/expedition, pemeriksaan hanya memvalidasi session.role, tanpa memeriksa apakah session.username adalah magang_masuk.
- Dampak di Produksi:
  Pengguna magang_masuk dapat mengirim permintaan API langsung ke /api/expedition untuk mengubah status atau mencatat tanda terima ekspedisi surat keluar, melewati pembatasan antarmuka.
- Rekomendasi Perbaikan:
  Tambahkan guard spesifik di /api/expedition POST:
  if (session.username === 'magang_masuk') {
    return NextResponse.json({ success: false, message: 'Akses ditolak. Akun Magang Surat Masuk tidak berhak mencatat ekspedisi surat keluar.' }, { status: 403 });
  }


[AUD-05] [P2] Inkonsistensi Otorisasi Akun Pengarsip (Rana Nur Syifa) Antara Database dan Antarmuka
- Lokasi: src/components/Sidebar.tsx:24, src/app/api/users/route.ts:33, src/app/api/audit/route.ts:25
- Cuplikan Kode:
  // src/components/Sidebar.tsx
  const isAdmin = isDeveloper || user.label === 'Super Admin' || user.username === 'admin';
  // src/app/api/users/route.ts
  if (session.username !== 'admin' && session.username !== 'developer') {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }
- Bukti Nyata:
  Di basis data TiDB, akun pengarsip memiliki role = 'SUPER_ADMIN'. Namun pada users.ts label akun bersangkutan adalah 'Pengelola Arsip Digital'. Di Sidebar.tsx, pemeriksaan isAdmin menguji kecocokan teks label === 'Super Admin' atau username === 'admin'. Akibatnya akun pengarsip tidak mendapat akses menu Manajemen Pengguna dan Audit Trail di sidebar serta ditolak HTTP 403 pada API users dan audit.
- Dampak di Produksi:
  Pengelola arsip digital yang memiliki wewenang administratif penuh di lapangan terhalang mengelola data aparatur pengguna dan meninjau audit trail.
- Rekomendasi Perbaikan:
  Gunakan pengecekan peran resmi (session.role === 'SUPER_ADMIN') ketimbang mencocokkan string label antarmuka atau daftar username statis.


[AUD-06] [P2] Full Table Scan dan Potensi Lock Contention pada Alokasi Slot Agenda Surat Masuk
- Lokasi: src/lib/letter-mutations.ts:28-32
- Cuplikan Kode:
  const [rows] = await conn.query<any[]>(
    'SELECT nomor_agenda FROM arsip_surat_masuk WHERE nomor_agenda LIKE ? FOR UPDATE',
    [`%/${year}`]
  );
- Bukti Nyata:
  Tabel arsip_surat_keluar memiliki kolom tahun yang terindeks (idx_sk_tahun_urut), sedangkan tabel arsip_surat_masuk tidak memiliki kolom tahun mandiri. Query SELECT FOR UPDATE menggunakan pola LIKE '%/2026' yang memicu pemindaian seluruh baris tabel (full table scan) di bawah transaksi pesimis.
- Dampak di Produksi:
  Jika volume surat masuk mencapai ribuan arsip dan terdapat pengunggahan simultan oleh beberapa petugas, rentang penguncian baris dapat menyebabkan antrean lock wait timeout pada klaster terdistribusi TiDB.
- Rekomendasi Perbaikan:
  Tambahkan kolom tahun INT NOT NULL pada tabel arsip_surat_masuk disertai indeks majemuk (tahun, tanggal_diterima) agar query penguncian hanya menyentuh partisi tahun berjalan.


[AUD-07] [P2] Tabel Laporan Eksekutif Mengalami Horizontal Overflow pada Viewport Mobile 375px
- Lokasi: src/components/ReportTablesPrimary.tsx dan src/components/ReportTablesSecondary.tsx
- Bukti Nyata:
  Hasil pengujian Chrome E2E pada viewport 375x812 mendeteksi elemen tabel laporan eksekutif melebihi lebar layar 375px (offenders: TABLE.w-full, THEAD, TR, TH).
- Dampak di Produksi:
  Tampilan tabel terpotong atau halaman bergeser ke samping jika dibuka melalui perangkat ponsel pintar layar sempit tanpa geser horizontal kontainer yang terisolasi.
- Rekomendasi Perbaikan:
  Pastikan seluruh elemen pembungkus tabel laporan memiliki kelas utilitas overflow-x-auto block w-full dengan border container yang membatasi pergeseran ke lebar viewport.



TEMUAN TINGKAT P3 (LOW - POLISH, HYGIENE, DAN PENGUJIAN)
--------------------------------------------------------------------------------

[AUD-08] [P3] Selektor Usang .new-form pada Skrip Pengujian Otomatis scripts/audit_e2e_optional_file.py
- Lokasi: scripts/audit_e2e_optional_file.py:42
- Cuplikan Kode:
  await page.wait_for_selector(".new-form", timeout=5000)
- Bukti Nyata:
  Komponen NewLetterModal.tsx telah dimodernisasi menggunakan kelas utilitas Tailwind (flex flex-col flex-1) tanpa kelas pembungkus .new-form. Akibatnya skrip uji mandiri audit_e2e_optional_file.py mengalami timeout saat mencari selektor tersebut, meskipun fungsionalitas UI di aplikasi nyata berjalan normal.
- Dampak di Produksi:
  Tidak berdampak pada pengguna akhir di produksi, namun mengganggu keandalan suite pengujian regresi internal.
- Rekomendasi Perbaikan:
  Perbarui selektor pada skrip pengujian menjadi .modal-overlay form atau form overflow-hidden.


[AUD-09] [P3] Peringatan Deprecasi Perintah next lint Menjelang Next.js 16
- Lokasi: package.json:8
- Cuplikan Kode:
  "scripts": {
    "lint": "next lint",
    ...
  }
- Bukti Nyata:
  Eksekusi npm run lint mengeluarkan pesan peringatan resmi: 'next lint is deprecated and will be removed in Next.js 16. For existing projects, migrate to the ESLint CLI: npx @next/codemod@canary next-lint-to-eslint-cli .'
- Dampak di Produksi:
  Tidak memengaruhi build Next.js 15 saat ini, namun perintah lint akan gagal saat proyek ditingkatkan ke Next.js 16 di masa mendatang.
- Rekomendasi Perbaikan:
  Ganti skrip lint pada package.json menjadi "lint": "eslint ." setelah memastikan file konfigurasi eslint mendukung eksekusi CLI mandiri.


[AUD-10] [P3] Validasi Folder Target Unggah Belum Membatasi Pembagian Folder Berdasarkan Username Magang
- Lokasi: src/app/api/upload/route.ts:26
- Cuplikan Kode:
  const folder = (formData.get('folder') as 'surat_masuk' | 'surat_keluar' | 'disposisi') || 'surat_masuk';
- Bukti Nyata:
  Meskipun route /api/letters menolak pendaftaran surat keluar oleh akun magang_masuk, endpoint /api/upload mengizinkan berkas fisik diunggah ke folder mana pun di Cloudinary selama pengguna memiliki peran PETUGAS_ARSIP.
- Dampak di Produksi:
  Dapat menimbulkan berkas yatim (orphaned file) di Cloudinary jika akun magang mengunggah berkas ke folder yang bukan kewenangannya sebelum permintaan penyimpanan surat ditolak.
- Rekomendasi Perbaikan:
  Tambahkan validasi keselarasan folder di /api/upload POST:
  if (session.username === 'magang_masuk' && folder === 'surat_keluar') {
    return NextResponse.json({ success: false, message: 'Akun Magang Masuk hanya berhak mengunggah ke folder surat masuk.' }, { status: 403 });
  }


================================================================================
3. CHECKLIST VERIFIKASI AREA AMAN (BERSIH)
================================================================================

Berikut adalah area dan modul yang telah diaudit secara mendalam dan dinyatakan aman, bersih, serta memenuhi standar:

[x] Proteksi SQL Injection:
    Seluruh query pada folder src/app/api dan src/lib menggunakan parameterized queries (placeholder tanda tanya '?') melalui mysql2 pool execute/query. Tidak ditemukan konkatenasi string SQL rentan injeksi.

[x] Proteksi SSRF pada Proxy PDF (/api/pdf):
    Endpoint memverifikasi sesi JWT kedinasan, memvalidasi format parameter dengan regex ketat (^sipasd/(surat_masuk|surat_keluar|disposisi|test)/[a-zA-Z0-9_.()-]+\.pdf$), memblokir path traversal '..', dan hanya mengunduh data melalui URL bertanda tangan Cloudinary privat resmi.

[x] Validasi Berkas Unggahan (/api/upload):
    Batas ukuran berkas 20 MB ditegakkan. Validasi ekstensi dan magic bytes terverifikasi ketat: PDF wajib diawali '%PDF-', gambar JPG diawali 0xFF 0xD8 0xFF, gambar PNG diawali 0x89 0x50 0x4E 0x47. Gambar otomatis dikonversi menjadi dokumen PDF standar A4.

[x] Mekanisme Rate Limiting Otentikasi:
    Proteksi brute-force login aktif berbasis IP (maksimal 15 percobaan per 15 menit) dan username (maksimal 5 percobaan gagal berturut-turut per 15 menit) dengan pencatatan audit kegagalan otomatis.

[x] Keamanan Token Sesi (JWT & Cookies):
    Token JWT ditandatangani menggunakan algoritma HS256 dengan masa berlaku 8 jam (jam dinas). Cookie sipasd_session dikonfigurasi httpOnly: true, sameSite: 'lax', dan secure: true pada lingkungan produksi.

[x] Ketahanan Duplikasi Slot Agenda Harian (workday-slot.ts):
    Alokasi nomor agenda 5 digit berbasis hari kerja (Senin s.d. Jumat kelipatan 50) dilindungi transaksi basis data dengan klausa FOR UPDATE dan constraint UNIQUE KEY uk_arsip_sm_agenda serta uk_arsip_sk_agenda. Overflow di atas 50 slot otomatis diberi sub-indeks pecahan (.01, .02) tanpa tabrakan.

[x] Konsistensi Query 6 Laporan Eksekutif:
    Query laporan 1 s.d. 6 pada reports-queries.ts dan reports-queries-secondary.ts konsisten, menggunakan batas tanggal aman, penanganan nilai NULL melalui COALESCE/LEFT JOIN, dan parameter tanggal lokal WITA (mencegah bias UTC server).

[x] Perlindungan Double-Submit Tombol Aksi:
    Seluruh modal (NewLetterModal, EditLetterModal, DeleteConfirmModal, ExpeditionFormModal, NewClassificationModal) memiliki state disabled={saving} atau disabled={deleting} dengan animasi spinner saat operasi jaringan berlangsung.

[x] Standar Cetak Kedinasan (@media print):
    Aturan cetak terverifikasi: Kop dinas resmi otomatis muncul (-webkit-print-color-adjust: exact), navigasi dan tombol filter otomatis disembunyikan (display: none), dan penataan ukuran halaman terkunci tepat (F4 210x330mm untuk Lembar Disposisi, A4 landscape untuk Laporan Eksekutif).

[x] Kebersihan Kode Sumber & Dependensi:
    Seluruh 113 berkas kode sumber di src/ memenuhi batasan arsitektur (maksimal 200 baris kode per berkas), bebas karakter em-dash atau en-dash, bebas rahasia hardcoded, dan tidak meninggalkan berkas sampah data uji di TiDB Cloud.


================================================================================
4. KESIMPULAN DAN REKOMENDASI TINDAKAN RILIS
================================================================================

Langkah Wajib Sebelum Menghubungkan Domain sipasd.my.id:
1. Pastikan variabel ALLOW_DEMO_LOGIN disetel bernilai 'false' pada dashboard hosting produksi (Vercel / Cloudflare / Server VPS).
2. Perbarui baris izin otorisasi pada src/app/api/reports/route.ts agar Kepala Dinas dan Administrator dapat melihat laporan eksekutif.
3. Terapkan sanitasi pesan error 500 pada API agar detail error basis data tidak tampil di publik.
4. Lakukan verifikasi akhir melalui browser Chrome pada domain publik sipasd.my.id setelah proses deployment selesai.
