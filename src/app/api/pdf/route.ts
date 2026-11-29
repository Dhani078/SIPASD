import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { getSession } from '@/lib/auth';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Sesi kedinasan diperlukan untuk membuka dokumen.' },
        { status: 401 }
      );
    }
    const { searchParams } = new URL(request.url);
    const rawUrl = searchParams.get('url') || '';
    const publicIdParam = searchParams.get('public_id') || '';
    const requestedName = searchParams.get('name') || searchParams.get('filename') || '';

    let publicId = publicIdParam;
    if (!publicId && rawUrl) {
      const match = rawUrl.match(/sipasd\/(surat_masuk|surat_keluar|disposisi|test)\/[^?#]+/);
      if (match) {
        publicId = match[0];
      }
    }

    if (!publicId) {
      return NextResponse.json(
        { success: false, message: 'Parameter public_id atau url tidak valid.' },
        { status: 400 }
      );
    }

    const cleanPublicId = publicId.replace(/\.pdf$/i, '') + '.pdf';
    if (!/^sipasd\/(surat_masuk|surat_keluar|disposisi|test)\/[a-zA-Z0-9_.()-]+\.pdf$/.test(cleanPublicId) || cleanPublicId.includes('..')) {
      return NextResponse.json(
        { success: false, message: 'Format public_id tidak diizinkan.' },
        { status: 400 }
      );
    }
    if (session.username === 'magang_masuk' && cleanPublicId.startsWith('sipasd/surat_keluar/')) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Akun Magang Surat Masuk tidak berhak membuka berkas Surat Keluar.' }, { status: 403 });
    }
    if (session.username === 'magang_keluar' && (cleanPublicId.startsWith('sipasd/surat_masuk/') || cleanPublicId.startsWith('sipasd/disposisi/'))) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Akun Magang Surat Keluar tidak berhak membuka berkas Surat Masuk.' }, { status: 403 });
    }

    let downloadFilename = 'naskah-dinas.pdf';
    if (requestedName) {
      const sanitized = requestedName.replace(/[^\w\s.,()_-]/g, '').trim();
      downloadFilename = sanitized.toLowerCase().endsWith('.pdf') ? sanitized : `${sanitized}.pdf`;
    } else {
      const rawBase = cleanPublicId.split('/').pop() || 'naskah-dinas.pdf';
      downloadFilename = rawBase.replace(/__[a-z0-9]{6,12}\.pdf$/i, '.pdf').replace(/_[a-f0-9]{6,8}\.pdf$/i, '.pdf');
    }

    const signedUrl = cloudinary.utils.private_download_url(cleanPublicId, 'pdf', {
      resource_type: 'raw',
      type: 'upload',
    });

    try {
      const pdfRes = await fetch(signedUrl);
      if (pdfRes.ok) {
        const buffer = await pdfRes.arrayBuffer();
        const encodedName = encodeURIComponent(downloadFilename);
        return new Response(buffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${downloadFilename}"; filename*=UTF-8''${encodedName}`,
            'X-Frame-Options': 'SAMEORIGIN',
            'Cache-Control': 'private, max-age=3600, must-revalidate',
          },
        });
      }
      const status = pdfRes.status === 404 ? 404 : 502;
      return NextResponse.json(
        { success: false, message: status === 404 ? 'Dokumen PDF tidak ditemukan di penyimpanan.' : 'Gagal memuat dokumen PDF dari penyimpanan.' },
        { status }
      );
    } catch (streamError) {
      console.error('PDF stream buffer fetch failed:', streamError);
      return NextResponse.json(
        { success: false, message: 'Gagal terhubung ke layanan penyimpanan dokumen PDF.' },
        { status: 502 }
      );
    }
  } catch (error: unknown) {
    console.error('API PDF Proxy error:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat dokumen PDF.' },
      { status: 500 }
    );
  }
}
