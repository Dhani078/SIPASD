LAPORAN FULL AUDIT END-TO-END MANUSIA (HYDROGEN)
SISTEM INFORMASI PENGELOLAAN ARSIP PERSURATAN DAN DISPOSISI (SIPASD v2.80.0)
Dinas Kepemudaan dan Olahraga Provinsi Kalimantan Selatan
Target Rilis: sipasd.my.id
Tanggal Audit: 30 November 2026
Auditor: Dhani078
Mode Audit: Read-Only Audit (Tanpa Modifikasi Source Code)

================================================================================
1. RINGKASAN EKSEKUTIF
================================================================================

Audit menyeluruh end-to-end telah dilaksanakan terhadap proyek SIPASD v2.80.0 (commit 243c944) mencakup gerbang kualitas statis, pengujian langsung seluruh 11 endpoint API backend, simulasi klik manusia di Google Chrome nyata pada port 3008 (Desktop 1366x768, 1280x900, dan Mobile 375x812), serta eksekusi 5 suite skrip E2E resmi repositori.

Status Gerbang Kualitas & Pengujian:
- Gate 1 (Linting - npm run lint): LULUS (0 error, 0 warning; catatan depresiasi next lint menjelang Next.js 16)
- Gate 2 (Typecheck - npm run typecheck): LULUS (tsc --noEmit bersih 0 error)
- Gate 3 (System Test - npm test): LULUS (6/6 modul lolos: TiDB 174 SM / 262 SK / 9 Users / 9 Bidang / 6 Klasifikasi, Cloudinary signed URL, 113 file src/ <= 200 LOC, 0 em-dash pada 188 file, security headers, 0 hardcoded secret)
- Gate 4 (Production Build - npm run build): LULUS (Next.js 15.5.29 build sukses 8.0s, 20 route, First Load JS shared 103 kB, halaman app 359 kB, Middleware 39.5 kB)
- Gate 5 (Audit API Langsung - 11 Route): LULUS FUNGSIONAL (11/11 route merespons sesuai RBAC; ditemukan 2 celah keamanan P1 dan catatan inkonsistensi P2/P3)
- Gate 6 (Simulasi Klik Manusia Chrome - 22 Skenario Utama + Verifikasi Detail): 20/22 PASS pada run pertama + verifikasi lanjutan mengonfirmasi 1 bug nyata pada tampilan NIP Manajemen Pengguna (HMN-03) dan 1 penyesuaian selektor label menu aksi disposisi (Ubah Disposisi terverifikasi berfungsi)
- Gate 7 (5 Suite Skrip E2E Repositori): LULUS 5/5 (master_chrome_audit.py 11/11 UI + 6/6 API, audit_e2e_intern_roles.py, audit_e2e_optional_file.py, test_print_pdf.py, audit_table_columns.py)
- Error Browser selama Simulasi Manusia Chrome: 0 console.error tak terduga, 0 pageerror, 0 failed network request (status >= 400 tak terduga).

Ringkasan Temuan:
- P0 (Blocker Rilis): 0 Temuan
- P1 (High - Keamanan): 2 Temuan (HMN-01, HMN-02)
- P2 (Medium - Data/UI/RBAC/Skalabilitas): 6 Temuan (HMN-03, HMN-04, HMN-05, HMN-06, HMN-07, HMN-08)
- P3 (Low - Polish & Konsistensi): 4 Temuan (HMN-09, HMN-10, HMN-11, HMN-12)

Kesimpulan Kelayakan Bimbingan & Rilis:
LAYAK DEMO BIMBINGAN / LAYAK RILIS DENGAN CATATAN PERBAIKAN (CONDITIONAL PASS).
Alur utama persuratan, 7 laporan eksekutif, ekspor Excel/CSV, pratinjau PDF, isolasi peran magang, dan tata letak cetak berjalan stabil tanpa error konsol. Sebelum rilis penuh ke publik di sipasd.my.id, temuan P1 (HMN-01 dan HMN-02) serta P2 tampilan NIP pada halaman Manajemen Pengguna (HMN-03) sangat disarankan untuk segera ditambal.

================================================================================
2. HASIL GERBANG STATIS & AUDIT BACKEND (11 ENDPOINT API)
================================================================================

A. Ukuran Bundle Produksi (npm run build)
- Shared First Load JS: 103 kB (chunks/255 46.6 kB, chunks/4bd1b696 54.2 kB, lain-lain 2.08 kB)
- Halaman Utama (/, /dashboard, /arsip-masuk, /arsip-keluar, /laporan, /login): 124 B (First Load JS 359 kB)
- Halaman /landing: 123 B (First Load JS 359 kB)
- Middleware: 39.5 kB
- Seluruh 11 route API bertanda dynamic (155 B / 103 kB)

B. Matrix Hasil Pengujian Langsung 11 Route API (Port 3008)

1. POST /api/auth/login & POST /api/auth/logout
   - Payload kosong ({}): HTTP 400 ('Username wajib diisi') - PASS
   - Password kosong non-quick: HTTP 400 ('Password wajib diisi') - PASS
   - Password salah: HTTP 401 ('Kredensial tidak valid atau akun tidak aktif') - PASS
   - Rate limit (5 gagal beruntun per username / 15 per IP): Percobaan ke-6 memblokir HTTP 429 + header Retry-After - PASS
   - Login valid (quick login developer saat ALLOW_DEMO_LOGIN=true): HTTP 200; Cookie sipasd_session membawa flag HttpOnly; SameSite=lax; Secure; Max-Age=28800 (8 jam) - PASS (CATATAN P1 HMN-01: isQuickLogin tetap aktif di NODE_ENV=production)
   - Logout POST /api/auth/logout: HTTP 200, Set-Cookie Max-Age=0; Expires=1970 - PASS

2. GET/POST/PUT/DELETE /api/letters
   - Anonim GET: HTTP 401 - PASS
   - Developer GET: HTTP 200 (174 Surat Masuk, 262 Surat Keluar) - PASS
   - Isolasi magang_masuk GET (dan bypass ?direction=out): Hanya mengembalikan direction=['in'] - PASS
   - Isolasi magang_keluar GET: Hanya mengembalikan direction=['out'] - PASS
   - Bypass POST tanpa parameter direction oleh magang_keluar: Default 'in' diblokir HTTP 403 - PASS
   - magang_masuk POST direction='out': HTTP 403 - PASS
   - kadis POST: HTTP 403 - PASS
   - Siklus CRUD Developer (POST -> PUT -> magang_keluar DELETE tanpa direction 403 -> DELETE): POST 200, PUT 200, DELETE 200, data uji bersih - PASS

3. GET /api/reports (Tipe 1..7 + Filter + Otorisasi)
   - kadis / admin / developer: HTTP 200 untuk type=1..7 (L1=174, L2=262, L3=9, L4=174, L5=6, L6=500, L7=262) - PASS
   - pengarsip / magang_masuk / magang_keluar: HTTP 403 - PASS
   - type=4 dengan startDate saja (2026-07-01): HTTP 200 (146 baris) - PASS
   - type=1 dengan endDate saja (2026-07-31): HTTP 200 (28 baris) - PASS
   - type=1 dengan rentang penuh 2026-07-01 s.d. 2026-07-31: HTTP 200 (0 baris) - PASS
   - type=1 dengan filter division='Pembudayaan Olahraga': HTTP 200 (47 baris) - PASS
   - type=3 dengan filter division='Subbagian Umum & Kepegawaian': HTTP 200 (1 baris) - PASS
   - type=4 dengan filter status='BELUM_SELESAI': HTTP 200 (15 baris) - PASS
   - type=6 dengan filter action='LOGIN_SUCCESS': HTTP 200 (313 baris) - PASS
   - type=99 (tidak valid): HTTP 400 - PASS

4. GET/POST /api/expedition
   - Developer GET: HTTP 200 (1 catatan) - PASS
   - magang_masuk GET: HTTP 403 - PASS
   - magang_masuk POST: HTTP 403 - PASS
   - kadis POST: HTTP 403 - PASS
   - Developer POST kosong: HTTP 400 - PASS
   - Developer POST surat_keluar_id fiktif: HTTP 404 - PASS

5. GET/POST /api/classification
   - GET terotentikasi: HTTP 200 (6 kode Permendagri) - PASS
   - kadis POST / magang_masuk POST: HTTP 403 - PASS
   - Duplikat kode '005': HTTP 409 - PASS
   - Payload kosong: HTTP 400 - PASS

6. POST /api/upload
   - Unggah PDF valid: HTTP 200 + cadangan Google Drive aktif (sudah dibersihkan kembali) - PASS
   - Unggah PNG valid (logo-kalsel.png): Konversi otomatis ke PDF, HTTP 200 + cadangan Google Drive aktif (sudah dibersihkan kembali) - PASS
   - File .txt: Ditolak HTTP 400 - PASS
   - File .pdf magic bytes palsu: Ditolak HTTP 400 - PASS
   - File .png magic bytes palsu: Ditolak HTTP 400 - PASS
   - Ukuran > 20 MB: Ditolak HTTP 400 - PASS
   - Folder tidak valid ('../etc'): Ditolak HTTP 400 - PASS
   - magang_masuk unggah ke folder surat_keluar: Ditolak HTTP 403 - PASS
   - magang_keluar unggah ke folder surat_masuk: Ditolak HTTP 403 - PASS

7. GET /api/pdf
   - Anonim: HTTP 401 - PASS
   - Path traversal ('sipasd/surat_masuk/../../etc/passwd'): HTTP 400 - PASS
   - SSRF ('url=http://169.254.169.254/latest/meta-data/'): HTTP 400 - PASS
   - Streaming SM valid (developer): HTTP 200, Content-Type: application/pdf, Cache-Control: private, max-age=3600, must-revalidate (2.816.546 bytes) - PASS
   - Isolasi magang_keluar buka SM / magang_masuk buka SK: HTTP 403 - PASS
   - Catatan P1 (HMN-02): Permintaan file public_id yang tidak ada di Cloudinary memicu fallback HTTP 307 ke signed URL Cloudinary yang memuat api_key dan signature.

8. GET /api/users, GET /api/audit, POST /api/ai/suggest
   - /api/users: developer & admin HTTP 200 (9 user); pengarsip, kadis, magang_masuk HTTP 403 - PASS
   - /api/audit: developer & admin HTTP 200 (100 log terbaru); pengarsip, kadis HTTP 403 - PASS
   - /api/ai/suggest: anonim HTTP 401, teks kosong HTTP 400, >5000 karakter HTTP 400, teks valid HTTP 200 ({code:'005', name:'Undangan', confidence:90}) - PASS
   - Sanitasi Error 500: Seluruh 11 route mengembalikan pesan generik tanpa membocorkan error SQL mentah TiDB/mysql2 ke client - PASS

================================================================================
3. LOG SKENARIO KLIK MANUSIA PER HALAMAN (GOOGLE CHROME)
================================================================================

1. Portal Publik (/)
   - [PASS] Muat Beranda, Logo, Teks Instansi, Statistik Publik, dan Audit Overflow 1366x768, 1280x900, 375x812 (1983 ms). Teks PEMERINTAH PROVINSI KALIMANTAN SELATAN dan Dinas Kepemudaan dan Olahraga tampil utuh; horizontal overflow root 0 px di desktop dan mobile.
   - [PASS] Buka dan Tutup Modal Standar SOP serta Modal Kode Klasifikasi (424 ms). Seluruh konten SOP 4 tahap dan 6 kode klasifikasi tampil jelas dan menutup normal via tombol X / ESC.
   - [PASS] Klik Chip Contoh Agenda ('0899') dan Isi Input Lacak ('1039') lalu klik Tombol Lacak (2444 ms). Keduanya mengarahkan pengguna publik dengan aman ke /login.

2. Halaman Login (/login)
   - [PASS] Uji Show/Hide Kata Sandi, Login Password Salah (401), dan Verifikasi 9 Tombol Quick Login (1133 ms). Input berganti type password/text/password; pesan error 'Kredensial tidak valid atau akun tidak aktif' tampil jelas; 9 tombol peran tersedia.
   - [PASS] Login sebagai pengarsip (Rana Nur Syifa) dan Cek Isolasi Menu Sidebar (874 ms). Menu Pusat Laporan Eksekutif, Manajemen Pengguna, dan Audit Trail tersembunyi penuh di sidebar. Logout kembali ke /.

3. Simulasi Bimbingan: Login sebagai kadis (Pebriadin Hapiz, AP, M.Si)
   - [PASS] Dashboard Eksekutif Kadis (6151 ms). Ke-4 kartu KPI tampil akurat: Surat Masuk (174 dokumen), Surat Keluar (262 dokumen), Total Dokumen Digital (436 berkas), Sifat Kilat & Segera (54 berkas). Grafik 12 bulan merender 12 grup bar. Klik kartu KPI, klik daftar bidang, dan klik chip venue mengarahkan ke halaman arsip terfilter dengan benar.
   - [PASS] Pusat Laporan Eksekutif (/laporan) muat Laporan 1 s.d. 7 satu per satu (5796 ms):
     - Laporan 1 (Agenda Masuk): 174 baris (439 ms)
     - Laporan 2 (Agenda Keluar): 262 baris (473 ms)
     - Laporan 3 (Rekap Disposisi Bidang): 9 baris (458 ms)
     - Laporan 4 (Monitoring Kepatuhan Disposisi): 174 baris (432 ms)
     - Laporan 5 (Rekap Volume Klasifikasi): 6 baris (483 ms)
     - Laporan 6 (Log Audit Trail): 500 baris (432 ms)
     - Laporan 7 (Rekapitulasi Buku Ekspedisi): 262 baris (577 ms)
   - [PASS] Uji Filter Laporan: Preset Periode (today=0, this_month=4, this_year=174, all=174), Tanggal Mulai saja pada Laporan 4 (146 baris), Penguncian Tombol Cetak saat 0 baris ('0 Baris (Tidak Ada Data)' disabled=true), serta klik Muat Ulang Data (5260 ms).
   - [PASS] Ekspor Excel (.xlsx) Laporan 1, 5, dan 7 (1901 ms):
     - Buku-Agenda-Surat-Masuk-all.xlsx (21.046 bytes, zip/xlsx valid)
     - Rekap-Volume-Klasifikasi-all.xlsx (6.978 bytes, zip/xlsx valid)
     - Rekap-Buku-Ekspedisi-all.xlsx (20.461 bytes, zip/xlsx valid)
   - [PASS] Uji Media Cetak (@media print) pada /laporan (1709 ms) & Mobile 375px:
     - Kop Dinas (Logo + PEMERINTAH PROVINSI KALIMANTAN SELATAN / DINAS KEPEMUDAAN DAN OLAHRAGA): flex (tampil)
     - Panel filter (.print:hidden) dan sidebar (.sidebar): none (tersembunyi)
     - Tabel tidak terpotong (tableRight=1366, clientW=1366, scrollW=1366)
     - Blok tanda tangan kiri (Kepala Dinas Pebriadin Hapiz, AP, M.Si, NIP 19780214 199612 1 001) dan kanan (Pengelola Arsip Rana Nur Syifa, NIP 19970101 202502 2 001): grid (utuh)
     - Root mobile 375px overflow: 0 px (catatan elemen TABLE internal di dalam overflow-x-auto tercatat di HMN-08).

4. Login sebagai developer (Full CRUD & Seluruh Menu)
   - [PASS] Login Developer (1222 ms).
   - [PASS] Arsip Surat Masuk (/arsip-masuk) Pencarian & Filter (2562 ms): Ketik '005/' (8 hasil), filter bidang 'Pembudayaan Olahraga' (15 hasil), filter sifat & venue, reset filter, serta paginasi halaman 2 lalu kembali ke halaman 1.
   - [PASS] PdfPreviewPanel & PrintDisposisiModal (13708 ms): Klik baris ber-PDF, iframe /api/pdf HTTP 200, tombol '1 Lembar Utuh'/'Lebar Penuh' dan 'Layar Penuh'/'Kecilkan' berfungsi; tombol 'Cetak Disposisi' membuka PrintDisposisiModal, ganti kertas A4/F4 normal, media print menyembunyikan .modal-actions dan menjaga lembar disposisi tidak terpotong. (Catatan: baris pertama pada halaman 1 belum memiliki Scan Lembar Disposisi sehingga tab scan diuji khusus lewat test_print_pdf.py yang terverifikasi HTTP 200, 719.519 bytes).
   - [PASS] Siklus CRUD Lengkap Surat Masuk (14509 ms): Klik 'Indeks Surat Baru', uji mode nomor manual dan kembali otomatis, ketik perihal untuk Rekomendasi AI dan klik 'Terapkan', scroll modal sampai bagian disposisi bawah dan tombol aksi terlihat penuh, simpan tanpa file -> muncul lencana 'Belum Ada Berkas' -> klik baris -> klik 'Unggah Berkas Sekarang' -> EditLetterModal + unggah public/logo-kalsel.png -> simpan -> lencana hilang & PDF terbuka -> hapus lewat DeleteConfirmModal -> terhapus bersih di TiDB dan Cloudinary.
   - [PASS] Arsip Surat Keluar (/arsip-keluar) (4451 ms): Kolom nomor surat keluar lengkap beserta subteks Agenda #, filter klasifikasi & bidang aktif, filter sarana/lokasi tidak ditampilkan, pratinjau PDF via /api/pdf HTTP 200.
   - [PASS] Riwayat Disposisi Fisik (?view=history) (2128 ms + verifikasi lanjutan menu): Klik semua tab status (Semua 174, Diterima Persuratan 10, Kepala Dinas 5, Selesai 159), klik tombol menu aksi baris memunculkan menu ['Lihat Naskah Surat', 'Ubah Disposisi'], dan klik 'Ubah Disposisi' membuka modal EditLetterModal. (Catatan P3 HMN-10: tidak ada tombol pintasan langsung 'Cetak Disposisi' di dropdown baris).
   - [PASS] Buku Ekspedisi (?view=distribution) (1723 ms): Klik tab Semua (262), Belum (261), Tercatat (1), buka modal 'Catat Distribusi' (ExpeditionFormModal) lalu klik Batal.
   - [PASS] Buku Agenda Excel (?view=agenda) (1118 ms): Tabel tampil 15 baris/halaman, unduhan Buku-Agenda-Dispora-2026.xlsx terverifikasi valid.
   - [PASS] Master Klasifikasi (?view=classification) (2468 ms): Ke-6 kode Permendagri (005, 045, 426, 427, 800, 900) tampil, modal Tambah Klasifikasi dibuka lalu ditutup via Batal.
   - [FAIL -> TERVERIFIKASI BUG HMN-03] Manajemen Pengguna (?view=users) (1182 ms): 9 akun tampil dan panel detail Rincian berfungsi, NAMUN 5 akun ASN (Administrator IT, Kadispora Pebriadin Hapiz, Norika Fajriana, Staf TU, Budiono) tampil berlabel 'NIM / ID: ...' alih-alih 'NIP: ...' karena NIP di TiDB menyimpan spasi (21 karakter, bukan 18 karakter). Hanya akun pengarsip yang benar berlabel 'NIP:'.
   - [PASS] Audit Trail (?view=audit) (1168 ms): Tabel log forensik WITA tampil 15 baris/halaman, unduhan file CSV (17.281 bytes) valid.
   - [PASS] Profil Pengguna (?view=profile) & Logout (972 ms): Membuka profil dari kartu bawah sidebar menampilkan halaman profil developer; tombol Logout mengarahkan kembali ke / dan permintaan /api/letters setelahnya langsung ditolak HTTP 401. (Catatan P2 HMN-03: di ProfileView developer NIM 2310010406 berlabel 'NIP BKN:').
   - [PASS] Verifikasi Mobile 375x812 di seluruh 11 halaman aplikasi (/dashboard, /arsip-masuk, /arsip-keluar, history, distribution, agenda, classification, users, audit, profile, /laporan): seluruhnya mencatat documentElement.overflow = 0.

5. Isolasi Peran Magang & 5 Skrip Audit Bawaan
   - [PASS] scripts/master_chrome_audit.py: 11/11 UI suite PASS, 6/6 API suite PASS, 0 console error.
   - [PASS] scripts/audit_e2e_intern_roles.py: magang_masuk dan magang_keluar 100% terisolasi di sidebar, route guard (/arsip-keluar <-> /arsip-masuk), modal lock direction, dan API guard HTTP 403.
   - [PASS] scripts/audit_e2e_optional_file.py: 9/9 langkah CRUD tanpa file -> unggah file -> hapus arsip lulus dengan 0 console error.
   - [PASS] scripts/test_print_pdf.py: @media print (/laporan) dan streaming Scan Disposisi PDF (719.519 bytes, HTTP 200) lulus.
   - [PASS] scripts/audit_table_columns.py: Struktur kolom Posisi Disposisi Surat Masuk & Nomor Surat Lengkap Surat Keluar lulus.

================================================================================
4. DAFTAR TEMUAN AUDIT (TERSTRUKTUR)
================================================================================

TEMUAN TINGKAT P0 (BLOCKER RILIS)
--------------------------------------------------------------------------------
Tidak ada temuan P0. Seluruh alur inti aplikasi berjalan stabil pada build produksi.

TEMUAN TINGKAT P1 (HIGH - RISIKO KEAMANAN)
--------------------------------------------------------------------------------

[HMN-01] [P1] Parameter isQuickLogin Masih Aktif di Mode Produksi Jika ALLOW_DEMO_LOGIN=true
- Lokasi: src/app/api/auth/login/route.ts:58
- Langkah Reproduksi:
  1. Jalankan server produksi (`npx next start -p 3008`, dimana NODE_ENV === 'production') dengan `.env.local` berisi `ALLOW_DEMO_LOGIN=true`.
  2. Kirim request `POST /api/auth/login` dengan JSON `{"username": "developer", "password": "", "isQuickLogin": true}`.
- Bukti Nyata:
  Endpoint membalas `HTTP 200` dan menerbitkan cookie sesi `sipasd_session` penuh tanpa memeriksa password bcrypt.
- Dampak saat Bimbingan / Produksi:
  Saat bimbingan lokal tombol Quick Login mempermudah demo peran, namun apabila `ALLOW_DEMO_LOGIN=true` lupa dimatikan di Vercel/hosting produksi `sipasd.my.id`, siapa saja di internet dapat mengambil alih akun Kadispora, Admin, atau Developer tanpa kata sandi.
- Saran Perbaikan:
  Tambahkan guard lingkungan eksplisit atau matikan `ALLOW_DEMO_LOGIN` pada production environment `sipasd.my.id`, dan perketat kondisi di `src/app/api/auth/login/route.ts:58` menjadi `Boolean(body.isQuickLogin && process.env.ALLOW_DEMO_LOGIN === 'true' && process.env.NODE_ENV !== 'production')` (atau gunakan flag terpisah `FORCE_DEMO_LOGIN_IN_PROD` jika memang diperlukan hanya untuk staging).

[HMN-02] [P1] Kebocoran Signed URL & API Key Cloudinary via Fallback Redirect 307 pada /api/pdf
- Lokasi: src/app/api/pdf/route.ts:84-90
- Langkah Reproduksi:
  1. Login ke aplikasi dengan akun sah.
  2. Akses `GET /api/pdf?public_id=sipasd/surat_masuk/nonexistent_file_999.pdf` tanpa mengikuti redirect.
- Bukti Nyata:
  Karena `fetch(signedUrl)` mengembalikan status 404 dari Cloudinary (`!pdfRes.ok`), kode mengeksekusi baris 88 (`NextResponse.redirect(signedUrl, 307)`). Respons aktual server:
  `HTTP 307 Location: https://api.cloudinary.com/v1_1/vqfpoekg/raw/download?timestamp=1795976355&public_id=sipasd%2Fsurat_masuk%2Fnonexistent_file_999.pdf&format=pdf&type=upload&signature=c731d867f09f6d21786ae0b684b0ac8c3111db25&api_key=966426338749991`
- Dampak saat Produksi:
  Mengekspos `api_key` Cloudinary dan signature unduhan ke browser pengguna serta history/proxy log setiap kali berkas gagal diambil dari Cloudinary.
- Saran Perbaikan:
  Hapus fallback `NextResponse.redirect(signedUrl, 307)`. Jika `!pdfRes.ok` atau `fetch(signedUrl)` throw error, kembalikan `NextResponse.json({ success: false, message: 'Dokumen PDF tidak ditemukan atau gagal dimuat.' }, { status: pdfRes?.status === 404 ? 404 : 502 })`.

TEMUAN TINGKAT P2 (MEDIUM - DATA, UI, RBAC, DAN SKALABILITAS)
--------------------------------------------------------------------------------

[HMN-03] [P2] Format Identitas Menampilkan Label "NIM / ID:" untuk 5 Akun ASN (Termasuk Kadispora) dan "NIP BKN:" untuk NIM Mahasiswa
- Lokasi: src/components/UsersManagementView.tsx:14-19, 140 dan src/components/ProfileView.tsx:57-62
- Langkah Reproduksi:
  1. Login sebagai `developer` lalu buka `/dashboard?view=users`.
  2. Amati baris akun `admin`, `kadis`, `subbag_keuangan`, `tu_umum`, `kabid_pora`, serta modal `Rincian`.
  3. Buka `/dashboard?view=profile` dari kartu kiri bawah sidebar saat login sebagai `developer`.
- Bukti Nyata dari Chrome:
  Pada `?view=users` tampil:
  `Pebriadin Hapiz, AP, M.Si | Kepala Dinas Kepemudaan dan Olahraga | NIM / ID: 19780214 199612 1 001`
  Hal ini terjadi karena `nip` di TiDB sudah mengandung spasi (panjang 21 karakter), sementara `UsersManagementView.tsx:16` mengecek `nip.length === 18` tanpa menghapus spasi terlebih dahulu. Hanya `pengarsip` (`199701012025022001`, tanpa spasi) yang terdeteksi 18 digit.
  Sebaliknya di `ProfileView.tsx:59`, akun `developer` menampilkan `NIP BKN: 2310010406`.
- Dampak saat Bimbingan / Produksi:
  Saat demo bimbingan, Kepala Dinas dan pejabat struktural tampak memiliki label "NIM / ID" di menu Manajemen Pengguna.
- Saran Perbaikan:
  Di `UsersManagementView.tsx`, normalisasi spasi dulu: `const clean = nip.replace(/\s+/g, '');` sebelum mengecek `clean.length === 18`. Di `ProfileView.tsx`, gunakan kondisi `clean.length === 18 ? 'NIP BKN:' : 'NIM / ID:'`.

[HMN-04] [P2] Berkas Cloudinary Lama Tidak Dihapus Saat Mengganti File di EditLetterModal dan Terdapat Sisa File Uji Lama di Cloudinary
- Lokasi: src/lib/letter-mutations.ts:123-133, 163-166
- Langkah Reproduksi:
  1. Edit surat yang sudah memiliki berkas melalui `EditLetterModal` dengan mengunggah file baru.
  2. Periksa perilaku `updateLetter` di `src/lib/letter-mutations.ts:163-166`.
- Bukti Nyata:
  `updateLetter` langsung menimpa kolom `file_url` dan `cloudinary_public_id` dengan nilai baru tanpa memanggil `deletePdf(oldPublicId)` untuk berkas sebelumnya. Selain itu, inspeksi langsung ke Cloudinary pada prefix `sipasd/surat_masuk/logo-kalsel` menemukan 21 file sisa uji coba terdahulu (`logo-kalsel_mwk*.pdf`, `logo-kalsel_mwn*.pdf`) sebelum akhirnya dibersihkan selama audit ini.
- Dampak saat Produksi:
  Menimbulkan penumpukan berkas yatim (orphaned files) di kuota penyimpanan Cloudinary ketika petugas mengganti berkas scan yang keliru atau menghapus surat dengan opsi `trashDrive` tidak dicentang.
- Saran Perbaikan:
  Simpan `cloudinary_public_id` lama sebelum `UPDATE` di `updateLetter`; jika ada `data.cloudinaryPublicId` baru yang berbeda, hapus `oldPublicId` via `deletePdf` setelah transaksi DB sukses.

[HMN-05] [P2] Ketidaksinkronan Role Database Akun pengarsip ('SUPER_ADMIN') vs Pembatasan Whitelist Username, dan Label Judul "6 Format Laporan"
- Lokasi:
  - src/components/ReportsFilterBar.tsx:30
  - src/app/api/reports/route.ts:15-18
  - src/app/api/users/route.ts:33
  - src/app/api/audit/route.ts:25
  - src/components/Sidebar.tsx:24
- Bukti Nyata:
  1. `ReportsFilterBar.tsx:30` masih menulis `Pusat Laporan & Keluaran Sistem (6 Format Laporan)`, padahal dropdown sudah berisi 7 laporan resmi (Laporan 1 s.d. Laporan 7: Rekapitulasi Buku Ekspedisi).
  2. Query langsung ke tabel `users` TiDB menunjukkan akun `pengarsip` memiliki `role = 'SUPER_ADMIN'`, namun API `/api/reports`, `/api/users`, `/api/audit`, dan `Sidebar.tsx` memblokir `pengarsip` berdasarkan whitelist string username (`admin` / `developer`).
- Dampak saat Bimbingan / Produksi:
  Ketidaksesuaian teks jumlah laporan (6 vs 7) bisa dipertanyakan saat sidang/bimbingan; selain itu jika ditambah akun admin baru selain username `admin`, akun tersebut tidak otomatis mendapat akses laporan/users/audit.
- Saran Perbaikan:
  Ubah teks judul `ReportsFilterBar.tsx:30` menjadi `(7 Format Laporan)`. Sesuaikan `role` akun `pengarsip` di TiDB menjadi `PETUGAS_ARSIP` (jika memang tidak berhak atas Users/Audit/Reports), lalu kembalikan pengecekan otorisasi ke berbasis `session.role === 'SUPER_ADMIN'`.

[HMN-06] [P2] ReportsManagementView Mempertahankan Data Laporan Sebelumnya Jika API Mengembalikan Error
- Lokasi: src/components/ReportsManagementView.tsx:62-70
- Bukti Nyata:
  Blok `if (!ignore && json.success)` hanya memperbarui state `data` saat respons sukses. Jika respons gagal (HTTP 403/500 atau `json.success === false`), state `data` lama tidak dikosongkan dan tidak ada banner error yang ditampilkan kepada pengguna.
- Dampak saat Produksi:
  Pengguna bisa salah mengira tabel yang tampil adalah hasil filter/jenis laporan baru padahal sebenarnya data stale dari permintaan sebelumnya.
- Saran Perbaikan:
  Tambahkan cabang `else if (!ignore) { setData([]); setSummary(null); setError(json.error || 'Gagal memuat laporan'); }` serta tampilkan pesan error pada UI.

[HMN-07] [P2] Full Table Scan & Potensi Lock Contention pada Alokasi Nomor Agenda Surat Masuk
- Lokasi: src/lib/letter-mutations.ts:30-33
- Bukti Nyata:
  Query `SELECT nomor_agenda FROM arsip_surat_masuk WHERE nomor_agenda LIKE ? FOR UPDATE` memakai wildcard di awal string (`%/${slotYear}`), sehingga mengunci seluruh baris tabel `arsip_surat_masuk` di TiDB ketika dua petugas menyimpan surat masuk secara bersamaan.
- Dampak saat Produksi:
  Skalabilitas menurun ketika volume arsip mencapai ribuan baris dan memicu risiko lock wait timeout pada konkurensi tinggi.
- Saran Perbaikan:
  Tambahkan kolom `tahun INT NOT NULL` dengan indeks majemuk pada `arsip_surat_masuk` seperti halnya `arsip_surat_keluar`.

[HMN-08] [P2] Lebar Elemen TABLE Laporan Melebihi 375px pada Viewport Mobile (Scroll Internal Kontainer)
- Lokasi: src/components/ReportTablesPrimary.tsx dan src/components/ReportTablesSecondary.tsx
- Bukti Nyata:
  Meski `document.documentElement.scrollWidth` tetap `375` (`overflow: 0` di tingkat halaman karena dibungkus `.overflow-x-auto`), pengecekan DOM pada `375x812` menunjukkan elemen `TABLE`, `THEAD`, `TR`, dan `TH` laporan memiliki lebar render melebihi 375 px karena kolom memakai lebar persentase tetap.
- Dampak saat Produksi:
  Pada layar ponsel sempit, pengguna harus menggeser tabel ke kanan secara horizontal di dalam kotak tabel untuk membaca kolom sifat/status.
- Saran Perbaikan:
  Tambahkan petunjuk visual geser horizontal pada mobile atau sediakan layout ringkas kartu mobile (`md:hidden`) untuk laporan ringkasan (L3 dan L5).

TEMUAN TINGKAT P3 (LOW - POLISH, HYGIENE, DAN EDGE CASE)
--------------------------------------------------------------------------------

[HMN-09] [P3] EditLetterModal Memakai Daftar Klasifikasi Statis, Tidak Dinamis dari /api/classification
- Lokasi: src/components/EditLetterModal.tsx:7, 104
- Bukti Nyata:
  `NewLetterModal.tsx:41` mengambil daftar kode klasifikasi terbaru dari `GET /api/classification`, sedangkan `EditLetterModal.tsx:104` masih me-render konstanta statis `classifications` dari `src/data/constants.ts`.
- Dampak: Jika admin menambahkan kode klasifikasi baru lewat Master Klasifikasi, kode baru tersebut dapat dipilih saat membuat surat baru tetapi tidak tersedia di dropdown saat mengedit surat.
- Saran Perbaikan: Sinkronkan `EditLetterModal.tsx` agar mengambil daftar klasifikasi dari `/api/classification` (atau menerima prop `classifications`).

[HMN-10] [P3] Menu Aksi Baris Riwayat Disposisi Belum Memiliki Pintasan Langsung "Cetak Disposisi"
- Lokasi: src/components/DispositionHistoryView.tsx:104 dan src/components/DispositionRowMenu.tsx:52-92
- Bukti Nyata:
  Dropdown aksi baris pada halaman Riwayat Disposisi (`?view=history`) hanya memuat opsi `Lihat Naskah Surat` dan `Ubah Disposisi` (serta `Lihat Scan Disposisi (PDF)` jika ada file scan). Untuk mencetak lembar disposisi dari halaman ini, petugas harus membuka `Lihat Naskah Surat` terlebih dahulu lalu klik `Cetak Disposisi`.
- Saran Perbaikan: Teruskan handler `onPrint` ke `DispositionHistoryView` dan `DispositionRowMenu` agar tersedia tombol langsung `Cetak Disposisi`.

[HMN-11] [P3] Validasi Retensi pada POST /api/classification & Closure Filter pada KPI Dashboard ke-4
- Lokasi:
  - src/app/api/classification/route.ts:49-50: `Number(body.retensi_aktif_tahun) || 2` mengubah angka `0` menjadi `2` dan masih menerima angka negatif (mis. `-5`).
  - src/components/DashboardView.tsx:77 & src/components/SipasdMainView.tsx:124: Saat klik kartu KPI ke-4 (`Sifat Kilat & Segera`), `go('in')` dan `setFilter('Urgent')` dipanggil dalam satu tick event handler sehingga `setFilters({ ...filters, urgency })` membaca snapshot state `filters` sebelum `go('in')` meresetnya. (Aman selama datang dari Dashboard karena `filters` kosong, namun rapuh terhadap perubahan state di masa depan).
- Saran Perbaikan: Validasi batas minimal `retensi >= 0` (dan batas atas wajar) di `/api/classification`, serta gunakan `archive('in', { urgency: 'Urgent' })` di `DashboardView.tsx`.

[HMN-12] [P3] Peringatan Depresiasi next lint Menjelang Next.js 16 & Fallback Angka Statis 260 di SipasdApp.tsx
- Lokasi: package.json:10 dan src/components/SipasdApp.tsx:108
- Bukti Nyata:
  `npm run lint` memunculkan pesan depresiasi `next lint is deprecated and will be removed in Next.js 16`. Pada `SipasdApp.tsx:108`, fallback `initialCounts?.out ?? 260` masih memakai angka lama 260 (tidak terlihat saat SSR aktif karena `letters.length > 0`).
- Saran Perbaikan: Migrasi skrip lint ke ESLint CLI dan perbarui fallback menjadi `0` atau nilai sinkron.

================================================================================
5. VERIFIKASI KEBERSIHAN LINGKUNGAN PASCA-AUDIT
================================================================================

- Server lokal port 3008 (`npx next start -p 3008`): Dihentikan bersih dan diverifikasi port 3008 sudah tidak listening.
- Data uji TiDB Cloud: Seluruh surat uji (API & Chrome CRUD) telah dihapus. Jumlah akhir terverifikasi kembali tepat 174 Surat Masuk dan 262 Surat Keluar.
- Penyimpanan Cloudinary: Seluruh file uji (`audit_test_*`, `audit_logo_*`, dan seluruh sisa `logo-kalsel_*` di `sipasd/surat_masuk/`) telah dihapus.
- Penyimpanan Google Drive: File uji `audit_test.pdf`, `audit_logo.pdf`, dan `logo-kalsel.pdf` telah dipindahkan ke Trash Google Drive (HTTP 200).
- File repositori (`git status`): Perubahan gambar tangkapan layar sementara di `public/` telah dikembalikan via `git checkout -- public/`. Satu-satunya file baru/berubah di repositori adalah `docs/FULL_HUMAN_E2E_AUDIT_HYDROGEN.md`.
