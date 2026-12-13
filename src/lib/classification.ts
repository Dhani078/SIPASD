import { query, queryOne } from '@/lib/db';
import type { KlasifikasiArsip } from '@/types';
import type { ResultSetHeader } from 'mysql2/promise';

export type ClassificationRecord = KlasifikasiArsip;

export const CORE_CLASSIFICATION_CODES = new Set(['005', '045', '426', '427', '800', '900']);

interface ClassificationDbRow {
  id: number;
  kode: string;
  nama_klasifikasi: string;
  uraian: string;
  retensi_aktif_tahun: number;
  retensi_inaktif_tahun: number;
  created_at?: string;
  sm_count?: number;
  sk_count?: number;
}

function toRecord(r: ClassificationDbRow): ClassificationRecord {
  const sm = Number(r.sm_count || 0);
  const sk = Number(r.sk_count || 0);
  return {
    id: Number(r.id),
    kode: r.kode,
    nama_klasifikasi: r.nama_klasifikasi,
    uraian: r.uraian,
    retensi_aktif_tahun: Number(r.retensi_aktif_tahun ?? 2),
    retensi_inaktif_tahun: Number(r.retensi_inaktif_tahun ?? 5),
    created_at: r.created_at,
    sm_count: sm,
    sk_count: sk,
    usage_count: sm + sk,
    is_core: CORE_CLASSIFICATION_CODES.has(r.kode),
  };
}

export async function getAllClassifications(): Promise<ClassificationRecord[]> {
  const rows = await query<ClassificationDbRow>(
    `SELECT k.id, k.kode, k.nama_klasifikasi, k.uraian,
            k.retensi_aktif_tahun, k.retensi_inaktif_tahun, k.created_at,
            (SELECT COUNT(*) FROM arsip_surat_masuk sm WHERE sm.kode_klasifikasi_id = k.id) AS sm_count,
            (SELECT COUNT(*) FROM arsip_surat_keluar sk WHERE sk.kode_klasifikasi_id = k.id) AS sk_count
     FROM klasifikasi_arsip k
     ORDER BY k.kode ASC`
  );
  return rows.map(toRecord);
}

export async function insertClassification(data: {
  kode: string;
  nama_klasifikasi: string;
  uraian: string;
  retensi_aktif_tahun?: number;
  retensi_inaktif_tahun?: number;
}): Promise<ClassificationRecord> {
  const existing = await queryOne<{ id: number }>(
    'SELECT id FROM klasifikasi_arsip WHERE kode = ? LIMIT 1',
    [data.kode]
  );
  if (existing) {
    throw new Error(`DUPLICATE:Kode klasifikasi '${data.kode}' sudah terdaftar di sistem.`);
  }

  const retAktif = data.retensi_aktif_tahun ?? 2;
  const retInaktif = data.retensi_inaktif_tahun ?? 5;

  const res = await query<ResultSetHeader>(
    'INSERT INTO klasifikasi_arsip (kode, nama_klasifikasi, uraian, retensi_aktif_tahun, retensi_inaktif_tahun) VALUES (?, ?, ?, ?, ?)',
    [data.kode, data.nama_klasifikasi, data.uraian, retAktif, retInaktif]
  );

  return toRecord({
    id: (res as unknown as ResultSetHeader).insertId || 0,
    kode: data.kode,
    nama_klasifikasi: data.nama_klasifikasi,
    uraian: data.uraian,
    retensi_aktif_tahun: retAktif,
    retensi_inaktif_tahun: retInaktif,
    sm_count: 0,
    sk_count: 0,
  });
}

export async function updateClassification(data: {
  id: number;
  kode: string;
  nama_klasifikasi: string;
  uraian?: string;
  retensi_aktif_tahun?: number;
  retensi_inaktif_tahun?: number;
}): Promise<ClassificationRecord> {
  const current = await queryOne<ClassificationDbRow>(
    `SELECT k.id, k.kode, k.nama_klasifikasi, k.uraian, k.retensi_aktif_tahun, k.retensi_inaktif_tahun,
            (SELECT COUNT(*) FROM arsip_surat_masuk sm WHERE sm.kode_klasifikasi_id = k.id) AS sm_count,
            (SELECT COUNT(*) FROM arsip_surat_keluar sk WHERE sk.kode_klasifikasi_id = k.id) AS sk_count
     FROM klasifikasi_arsip k WHERE k.id = ? LIMIT 1`,
    [data.id]
  );
  if (!current) {
    throw new Error('NOT_FOUND:Klasifikasi arsip tidak ditemukan.');
  }

  const dup = await queryOne<{ id: number }>(
    'SELECT id FROM klasifikasi_arsip WHERE kode = ? AND id <> ? LIMIT 1',
    [data.kode, data.id]
  );
  if (dup) {
    throw new Error(`DUPLICATE:Kode klasifikasi '${data.kode}' sudah digunakan oleh entri lain.`);
  }

  const nextUraian = data.uraian !== undefined ? data.uraian : current.uraian;
  const nextAktif = data.retensi_aktif_tahun ?? current.retensi_aktif_tahun;
  const nextInaktif = data.retensi_inaktif_tahun ?? current.retensi_inaktif_tahun;

  await query(
    'UPDATE klasifikasi_arsip SET kode = ?, nama_klasifikasi = ?, uraian = ?, retensi_aktif_tahun = ?, retensi_inaktif_tahun = ? WHERE id = ?',
    [data.kode, data.nama_klasifikasi, nextUraian, nextAktif, nextInaktif, data.id]
  );

  return toRecord({
    ...current,
    kode: data.kode,
    nama_klasifikasi: data.nama_klasifikasi,
    uraian: nextUraian,
    retensi_aktif_tahun: nextAktif,
    retensi_inaktif_tahun: nextInaktif,
  });
}

export async function deleteClassificationById(id: number): Promise<{ kode: string; nama_klasifikasi: string }> {
  const current = await queryOne<ClassificationDbRow>(
    `SELECT k.id, k.kode, k.nama_klasifikasi,
            (SELECT COUNT(*) FROM arsip_surat_masuk sm WHERE sm.kode_klasifikasi_id = k.id) AS sm_count,
            (SELECT COUNT(*) FROM arsip_surat_keluar sk WHERE sk.kode_klasifikasi_id = k.id) AS sk_count
     FROM klasifikasi_arsip k WHERE k.id = ? LIMIT 1`,
    [id]
  );
  if (!current) {
    throw new Error('NOT_FOUND:Klasifikasi arsip tidak ditemukan.');
  }
  if (CORE_CLASSIFICATION_CODES.has(current.kode)) {
    throw new Error(`CORE_PROTECTED:Kode baku SPBE '${current.kode}' tidak dapat dihapus. Gunakan fitur Edit untuk merapikan nama atau uraian.`);
  }

  const totalRefs = Number(current.sm_count || 0) + Number(current.sk_count || 0);
  if (totalRefs > 0) {
    throw new Error(
      `IN_USE:Klasifikasi '${current.kode}' masih digunakan oleh ${totalRefs} arsip surat. Pindahkan arsipnya atau gunakan fitur Edit.`
    );
  }

  await query('DELETE FROM klasifikasi_arsip WHERE id = ?', [id]);
  return { kode: current.kode, nama_klasifikasi: current.nama_klasifikasi };
}
