import { NextResponse } from 'next/server';
import {
  getAllClassifications,
  insertClassification,
  updateClassification,
  deleteClassificationById,
} from '@/lib/classification';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import type { UserSession } from '@/types';

function canManageClassification(session: UserSession): boolean {
  const u = session.username.toLowerCase();
  const n = session.namaLengkap.toLowerCase();
  return (
    u === 'developer' ||
    u === 'pengarsip' ||
    u === 'rana' ||
    u === 'admin' ||
    n.includes('rana') ||
    session.role === 'SUPER_ADMIN'
  );
}

const cleanStr = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : '';

function parseRetention(body: Record<string, unknown>) {
  const rawAktif = Number(body.retensi_aktif_tahun);
  const rawInaktif = Number(body.retensi_inaktif_tahun);
  const badAktif = body.retensi_aktif_tahun !== undefined && (Number.isNaN(rawAktif) || rawAktif < 0 || rawAktif > 50);
  const badInaktif = body.retensi_inaktif_tahun !== undefined && (Number.isNaN(rawInaktif) || rawInaktif < 0 || rawInaktif > 50);
  if (badAktif || badInaktif) return null;
  return {
    retAktif: body.retensi_aktif_tahun !== undefined ? Math.floor(rawAktif) : undefined,
    retInaktif: body.retensi_inaktif_tahun !== undefined ? Math.floor(rawInaktif) : undefined,
  };
}

function handleMutationError(err: unknown, fallback: string) {
  const msg = err instanceof Error ? err.message : '';
  if (msg.startsWith('NOT_FOUND:')) {
    return NextResponse.json({ success: false, message: msg.replace('NOT_FOUND:', '') }, { status: 404 });
  }
  if (msg.startsWith('DUPLICATE:') || msg.startsWith('IN_USE:')) {
    return NextResponse.json({ success: false, message: msg.replace(/^(DUPLICATE:|IN_USE:)/, '') }, { status: 409 });
  }
  if (msg.startsWith('CORE_PROTECTED:')) {
    return NextResponse.json({ success: false, message: msg.replace('CORE_PROTECTED:', '') }, { status: 400 });
  }
  console.error('API Classification error:', err);
  return NextResponse.json({ success: false, message: fallback }, { status: 500 });
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    }
    const list = await getAllClassifications();
    return NextResponse.json({ success: true, data: list });
  } catch (err: unknown) {
    console.error('API Classification GET error:', err);
    return NextResponse.json({ success: false, message: 'Gagal memuat klasifikasi arsip' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    if (!canManageClassification(session)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Hanya Developer dan akun Rana yang berwenang menambah klasifikasi.' },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const kode = cleanStr(body.kode, 20);
    const nama = cleanStr(body.nama_klasifikasi || body.title, 100);
    const uraian = cleanStr(body.uraian || body.desc, 500);
    const ret = parseRetention(body);
    if (!ret) return NextResponse.json({ success: false, message: 'Masa retensi harus berupa angka antara 0 hingga 50 tahun.' }, { status: 400 });
    if (!kode || !nama) return NextResponse.json({ success: false, message: 'Kode dan nama klasifikasi wajib diisi.' }, { status: 400 });

    const created = await insertClassification({
      kode,
      nama_klasifikasi: nama,
      uraian: uraian || `${nama} lingkungan Dispora Prov. Kalsel`,
      retensi_aktif_tahun: ret.retAktif ?? 2,
      retensi_inaktif_tahun: ret.retInaktif ?? 5,
    });

    await logAudit('TAMBAH_KLASIFIKASI', 'klasifikasi_arsip', kode, session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown');
    return NextResponse.json({ success: true, message: `Kode klasifikasi ${kode} berhasil ditambahkan ke TiDB Cloud.`, data: created });
  } catch (err: unknown) {
    return handleMutationError(err, 'Gagal menambahkan kode klasifikasi.');
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    if (!canManageClassification(session)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Hanya Developer dan akun Rana yang berwenang mengubah klasifikasi.' },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = Number(body.id);
    const kode = cleanStr(body.kode, 20);
    const nama = cleanStr(body.nama_klasifikasi || body.title, 100);
    const hasUraian = body.uraian !== undefined || body.desc !== undefined;
    const uraian = hasUraian ? cleanStr(body.uraian ?? body.desc, 500) : undefined;
    const ret = parseRetention(body);
    if (!ret) return NextResponse.json({ success: false, message: 'Masa retensi harus berupa angka antara 0 hingga 50 tahun.' }, { status: 400 });
    if (!Number.isInteger(id) || id <= 0 || !kode || !nama) {
      return NextResponse.json({ success: false, message: 'ID, kode, dan nama klasifikasi wajib diisi dengan benar.' }, { status: 400 });
    }

    const updated = await updateClassification({
      id,
      kode,
      nama_klasifikasi: nama,
      uraian: uraian !== undefined ? (uraian || `${nama} lingkungan Dispora Prov. Kalsel`) : undefined,
      retensi_aktif_tahun: ret.retAktif,
      retensi_inaktif_tahun: ret.retInaktif,
    });

    await logAudit('EDIT_KLASIFIKASI', 'klasifikasi_arsip', String(id), session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown', { kode, nama });
    return NextResponse.json({ success: true, message: `Klasifikasi ${kode} berhasil diperbarui.`, data: updated });
  } catch (err: unknown) {
    return handleMutationError(err, 'Gagal memperbarui kode klasifikasi.');
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    if (!canManageClassification(session)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Hanya Developer dan akun Rana yang berwenang menghapus klasifikasi.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, message: 'Parameter ID klasifikasi wajib diisi.' }, { status: 400 });
    }

    const removed = await deleteClassificationById(id);
    await logAudit('HAPUS_KLASIFIKASI', 'klasifikasi_arsip', String(id), session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown', removed);
    return NextResponse.json({ success: true, message: `Kode klasifikasi '${removed.kode}' berhasil dihapus permanen.` });
  } catch (err: unknown) {
    return handleMutationError(err, 'Gagal menghapus kode klasifikasi.');
  }
}
