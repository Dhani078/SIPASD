import { query, queryOne } from '@/lib/db';
import { mapDivision } from '@/lib/letter-helpers';
import type { BidangDispora } from '@/types';
import type { ResultSetHeader } from 'mysql2/promise';

const CORE_DIVISION_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);

interface DivisionDbRow {
  id: number;
  kode_bidang: string;
  nama_bidang: string;
  nama_kepala: string;
  nip_kepala: string;
}

function toDivisionRecord(row: DivisionDbRow): BidangDispora {
  return {
    id: Number(row.id),
    kode_bidang: row.kode_bidang,
    nama_bidang: row.nama_bidang,
    display_name: mapDivision(row.nama_bidang),
    nama_kepala: row.nama_kepala,
    nip_kepala: row.nip_kepala,
    is_core: CORE_DIVISION_IDS.has(Number(row.id)),
  };
}

export async function getAllDivisions(): Promise<BidangDispora[]> {
  const rows = await query<DivisionDbRow>(
    'SELECT id, kode_bidang, nama_bidang, nama_kepala, nip_kepala FROM bidang_dispora ORDER BY id ASC'
  );
  return rows.map(toDivisionRecord);
}

async function ensureUniqueName(namaBidang: string, excludeId?: number) {
  const all = await getAllDivisions();
  const targetDisplay = mapDivision(namaBidang).toLowerCase();
  const targetRaw = namaBidang.trim().toLowerCase();
  const dup = all.find(
    (d) =>
      d.id !== excludeId &&
      (d.nama_bidang.trim().toLowerCase() === targetRaw ||
        (d.display_name || '').trim().toLowerCase() === targetDisplay)
  );
  if (dup) {
    throw new Error(`DUPLICATE:Bidang atau seksi '${namaBidang}' sudah terdaftar.`);
  }
}

export async function insertDivision(data: {
  nama_bidang: string;
  kode_bidang?: string;
  nama_kepala?: string;
  nip_kepala?: string;
}): Promise<BidangDispora> {
  await ensureUniqueName(data.nama_bidang);

  let kode = (data.kode_bidang || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20);
  if (!kode) {
    kode = `UNIT_${Date.now().toString(36).toUpperCase().slice(-8)}`;
  }

  const existingCode = await queryOne<{ id: number }>(
    'SELECT id FROM bidang_dispora WHERE UPPER(kode_bidang) = ? LIMIT 1',
    [kode]
  );
  if (existingCode) {
    kode = `${kode.slice(0, 14)}_${Math.floor(100 + Math.random() * 899)}`;
  }

  const kepala = (data.nama_kepala || '').trim() || '-';
  const nip = (data.nip_kepala || '').trim() || '-';

  const res = await query<ResultSetHeader>(
    'INSERT INTO bidang_dispora (kode_bidang, nama_bidang, nama_kepala, nip_kepala) VALUES (?, ?, ?, ?)',
    [kode, data.nama_bidang, kepala, nip]
  );
  const newId = Number((res as unknown as ResultSetHeader).insertId || 0);

  return {
    id: newId,
    kode_bidang: kode,
    nama_bidang: data.nama_bidang,
    display_name: mapDivision(data.nama_bidang),
    nama_kepala: kepala,
    nip_kepala: nip,
    is_core: false,
  };
}

export async function updateDivision(data: {
  id: number;
  nama_bidang: string;
  kode_bidang?: string;
  nama_kepala?: string;
}): Promise<BidangDispora> {
  const current = await queryOne<DivisionDbRow>(
    'SELECT id, kode_bidang, nama_bidang, nama_kepala, nip_kepala FROM bidang_dispora WHERE id = ? LIMIT 1',
    [data.id]
  );
  if (!current) {
    throw new Error('NOT_FOUND:Bidang atau seksi tidak ditemukan.');
  }

  await ensureUniqueName(data.nama_bidang, data.id);

  const nextKode = data.kode_bidang
    ? data.kode_bidang.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 20) || current.kode_bidang
    : current.kode_bidang;
  const nextKepala = data.nama_kepala !== undefined ? data.nama_kepala.trim() || '-' : current.nama_kepala;

  await query(
    'UPDATE bidang_dispora SET nama_bidang = ?, kode_bidang = ?, nama_kepala = ? WHERE id = ?',
    [data.nama_bidang, nextKode, nextKepala, data.id]
  );

  return toDivisionRecord({
    ...current,
    kode_bidang: nextKode,
    nama_bidang: data.nama_bidang,
    nama_kepala: nextKepala,
  });
}

export async function deleteDivisionById(id: number): Promise<string> {
  const current = await queryOne<DivisionDbRow>(
    'SELECT id, kode_bidang, nama_bidang, nama_kepala, nip_kepala FROM bidang_dispora WHERE id = ? LIMIT 1',
    [id]
  );
  if (!current) {
    throw new Error('NOT_FOUND:Bidang atau seksi tidak ditemukan.');
  }
  if (CORE_DIVISION_IDS.has(id)) {
    throw new Error('CORE_PROTECTED:Unit kerja induk Dispora tidak dapat dihapus.');
  }

  const [skCnt, dispCnt] = await Promise.all([
    queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM arsip_surat_keluar WHERE bidang_pemrakarsa_id = ?', [id]),
    queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM riwayat_disposisi WHERE kepada_bidang_id = ?', [id]),
  ]);
  const totalRefs = Number(skCnt?.cnt || 0) + Number(dispCnt?.cnt || 0);
  if (totalRefs > 0) {
    throw new Error(`IN_USE:Unit kerja masih digunakan pada ${totalRefs} arsip surat. Gunakan fitur Edit untuk mengubah namanya.`);
  }

  await query('DELETE FROM bidang_dispora WHERE id = ?', [id]);
  return current.nama_bidang;
}
