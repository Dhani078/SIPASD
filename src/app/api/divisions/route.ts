import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { getAllDivisions, insertDivision, updateDivision, deleteDivisionById } from '@/lib/divisions';

function canManageDivisions(role?: string): boolean {
  return role === 'SUPER_ADMIN' || role === 'PETUGAS_ARSIP';
}

const cleanText = (v: unknown, max = 100) =>
  typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : '';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    }
    const data = await getAllDivisions();
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    console.error('API Divisions GET error:', err);
    return NextResponse.json({ success: false, message: 'Gagal memuat daftar bidang pemrakarsa.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    }
    if (!canManageDivisions(session.role)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Peran tidak memiliki izin menambah bidang.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const nama = cleanText(body.nama_bidang || body.name, 100);
    const kode = cleanText(body.kode_bidang || body.code, 20);
    const kepala = cleanText(body.nama_kepala, 100);

    if (nama.length < 2) {
      return NextResponse.json({ success: false, message: 'Nama bidang / seksi minimal 2 karakter.' }, { status: 400 });
    }

    const created = await insertDivision({ nama_bidang: nama, kode_bidang: kode, nama_kepala: kepala });
    await logAudit('TAMBAH_BIDANG', 'bidang_dispora', String(created.id), session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown', { nama });

    return NextResponse.json({ success: true, message: `Bidang/seksi '${created.display_name}' berhasil disimpan.`, data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('DUPLICATE:')) {
      return NextResponse.json({ success: false, message: msg.replace('DUPLICATE:', '') }, { status: 409 });
    }
    console.error('API Divisions POST error:', err);
    return NextResponse.json({ success: false, message: 'Gagal menyimpan bidang pemrakarsa.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    }
    if (!canManageDivisions(session.role)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Peran tidak memiliki izin mengubah bidang.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    const nama = cleanText(body.nama_bidang || body.name, 100);
    const kode = body.kode_bidang !== undefined ? cleanText(body.kode_bidang, 20) : undefined;
    const kepala = body.nama_kepala !== undefined ? cleanText(body.nama_kepala, 100) : undefined;

    if (!Number.isInteger(id) || id <= 0 || nama.length < 2) {
      return NextResponse.json({ success: false, message: 'ID dan nama bidang / seksi wajib diisi dengan benar.' }, { status: 400 });
    }

    const updated = await updateDivision({ id, nama_bidang: nama, kode_bidang: kode, nama_kepala: kepala });
    await logAudit('EDIT_BIDANG', 'bidang_dispora', String(id), session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown', { nama });

    return NextResponse.json({ success: true, message: `Bidang/seksi berhasil diperbarui menjadi '${updated.display_name}'.`, data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('NOT_FOUND:')) {
      return NextResponse.json({ success: false, message: msg.replace('NOT_FOUND:', '') }, { status: 404 });
    }
    if (msg.startsWith('DUPLICATE:')) {
      return NextResponse.json({ success: false, message: msg.replace('DUPLICATE:', '') }, { status: 409 });
    }
    console.error('API Divisions PUT error:', err);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui bidang pemrakarsa.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Sesi tidak ditemukan.' }, { status: 401 });
    }
    if (!canManageDivisions(session.role)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Peran tidak memiliki izin menghapus bidang.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, message: 'Parameter ID bidang wajib diisi.' }, { status: 400 });
    }

    const deletedName = await deleteDivisionById(id);
    await logAudit('HAPUS_BIDANG', 'bidang_dispora', String(id), session.id, getClientIp(request), request.headers.get('user-agent') || 'Unknown', { nama: deletedName });

    return NextResponse.json({ success: true, message: `Bidang/seksi '${deletedName}' berhasil dihapus.` });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('NOT_FOUND:')) {
      return NextResponse.json({ success: false, message: msg.replace('NOT_FOUND:', '') }, { status: 404 });
    }
    if (msg.startsWith('CORE_PROTECTED:')) {
      return NextResponse.json({ success: false, message: msg.replace('CORE_PROTECTED:', '') }, { status: 400 });
    }
    if (msg.startsWith('IN_USE:')) {
      return NextResponse.json({ success: false, message: msg.replace('IN_USE:', '') }, { status: 409 });
    }
    console.error('API Divisions DELETE error:', err);
    return NextResponse.json({ success: false, message: 'Gagal menghapus bidang pemrakarsa.' }, { status: 500 });
  }
}
