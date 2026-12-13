export type UserRole = 'SUPER_ADMIN' | 'PETUGAS_ARSIP' | 'PIMPINAN' | 'BIDANG';

export type SifatSurat = 'BIASA' | 'PENTING' | 'SEGERA' | 'KILAT';

export type Urgency = 'Kilat' | 'Segera' | 'Penting' | 'Biasa';

export type Direction = 'in' | 'out';

export interface UserSession {
  id: string;
  nip: string;
  namaLengkap: string;
  username: string;
  email: string;
  role: UserRole;
  jabatan: string;
  unitKerja: string;
}

export interface DemoUser {
  username: string;
  name: string;
  role: string;
  label: string;
  initials: string;
  nip?: string;
  email?: string;
  unitKerja?: string;
}

export interface Disposition {
  official: string;
  date: string;
  division: string;
  instructions: string[];
  notes: string;
  status?: 'BELUM_DIPROSES' | 'PROSES' | 'SELESAI';
  fileUrl?: string | null;
  driveUrl?: string | null;
  fileName?: string | null;
}

export interface LetterRecord {
  id: string; // Nomor Agenda
  number: string; // Nomor Surat
  origin: string; // Asal atau Tujuan Instansi
  subject: string; // Perihal
  date: string; // Tanggal Surat YYYY-MM-DD
  receivedDate?: string; // Tanggal Diterima (Masuk) atau Tanggal Diterbitkan (Keluar) YYYY-MM-DD
  type: Urgency; // Sifat Surat
  direction: Direction; // in | out
  classification: string; // Kode Klasifikasi
  venue: string; // Venue Olahraga
  requesterName?: string; // Petugas Peminta Nomor
  division: string; // Bidang
  disposition: Disposition;
  fileUrl?: string; // Cloudinary CDN streaming URL
  cloudinaryPublicId?: string; // Cloudinary public_id
  driveUrl?: string; // Google Drive backup URL
  rawId?: string; // Database UUID
  fileName?: string; // Nama berkas PDF asli
  dispositionFileUrl?: string | null; // Manual uploaded disposition PDF
  dispositionDriveUrl?: string | null;
  dispositionFileName?: string | null;
}

export interface ArchiveFilters {
  query: string;
  urgency: string;
  classification: string;
  venue: string;
  division: string;
  year?: string;
  month?: string;
}

export interface ArsipSuratMasuk {
  id: string;
  nomor_agenda: string;
  nomor_surat: string;
  tanggal_surat: string;
  tanggal_diterima: string;
  asal_instansi: string;
  perihal: string;
  ringkasan_isi?: string | null;
  sifat_surat: SifatSurat;
  file_url: string;
  cloudinary_public_id?: string | null;
  drive_url?: string | null;
  file_name_original?: string | null;
  file_size_bytes?: number;
  indexed_by: string;
  created_at: string;
  pejabat_pendisposisi?: string | null;
  nama_bidang_disposisi?: string | null;
  instruksi_tercatat?: string | null;
  status_penyelesaian?: string | null;
  file_disposisi_url?: string | null;
  disposisi_drive_url?: string | null;
  disposisi_file_name?: string | null;
}

export interface ArsipSuratKeluar {
  id: string;
  nomor_agenda: string;
  nomor_surat: string;
  nomor_urut: number;
  tahun: number;
  kode_klasifikasi_id: number;
  kode_klasifikasi?: string;
  nama_klasifikasi?: string;
  bidang_pemrakarsa_id: number;
  nama_bidang?: string;
  tanggal_surat: string;
  tujuan_instansi: string;
  perihal: string;
  ringkasan_isi?: string | null;
  file_url: string;
  cloudinary_public_id?: string | null;
  drive_url?: string | null;
  file_name_original?: string | null;
  file_size_bytes?: number;
  indexed_by: string;
  created_at: string;
}

export interface RiwayatDisposisi {
  id: string;
  surat_masuk_id: string;
  pejabat_pendisposisi: string;
  tanggal_disposisi: string;
  kepada_bidang_id: number;
  nama_bidang?: string;
  batas_waktu?: string | null;
  instruksi_tercatat: string;
  catatan_tertulis?: string | null;
  status_penyelesaian: string;
  file_disposisi_url?: string | null;
  disposisi_drive_url?: string | null;
  disposisi_file_name?: string | null;
  keterangan_tindak_lanjut?: string | null;
  created_at: string;
}

export interface KlasifikasiArsip {
  id: number;
  kode: string;
  nama_klasifikasi: string;
  uraian: string;
  retensi_aktif_tahun: number;
  retensi_inaktif_tahun: number;
  created_at?: string;
  sm_count?: number;
  sk_count?: number;
  usage_count?: number;
  is_core?: boolean;
}

export interface BidangDispora {
  id: number;
  kode_bidang: string;
  nama_bidang: string;
  display_name?: string;
  nama_kepala: string;
  nip_kepala: string;
  is_core?: boolean;
}
