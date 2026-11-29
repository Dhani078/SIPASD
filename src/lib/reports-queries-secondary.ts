import { getDbPool } from '@/lib/db';
import { classifyText } from '@/lib/classifier';

export async function getReportKepatuhan(
  todayDate: string,
  status: string,
  startDate?: string,
  endDate?: string
) {
  const pool = getDbPool();
  const hasDate = startDate || endDate ? 1 : 0;
  const dateStart = startDate || '2020-01-01';
  const dateEnd = endDate || '2030-12-31';

  const [rows] = await pool.query(
    `SELECT m.nomor_agenda, m.perihal,
            b.nama_bidang AS bidang_tujuan,
            d.pejabat_pendisposisi, d.batas_waktu, d.status_penyelesaian,
            CASE 
              WHEN d.status_penyelesaian = 'SELESAI' THEN 'Sudah Selesai'
              WHEN d.batas_waktu IS NULL THEN 'Tanpa Batas Waktu'
              WHEN DATEDIFF(d.batas_waktu, ?) < 0 
                   THEN CONCAT('Terlambat ', ABS(DATEDIFF(d.batas_waktu, ?)), ' Hari')
              WHEN DATEDIFF(d.batas_waktu, ?) = 0 THEN 'Jatuh Tempo Hari Ini'
              ELSE CONCAT(DATEDIFF(d.batas_waktu, ?), ' Hari Tersisa')
            END AS status_monitoring
     FROM riwayat_disposisi d
     INNER JOIN arsip_surat_masuk m ON d.surat_masuk_id = m.id
     INNER JOIN bidang_dispora b ON d.kepada_bidang_id = b.id
     WHERE ( ? = 'SEMUA' 
             OR (? = 'BELUM_SELESAI' AND d.status_penyelesaian IN ('PROSES', 'BELUM_DIPROSES'))
             OR d.status_penyelesaian = ? )
       AND ( ? = 0 OR d.tanggal_disposisi BETWEEN ? AND ? )
     ORDER BY d.batas_waktu ASC, d.id ASC`,
    [
      todayDate, todayDate, todayDate, todayDate,
      status, status, status,
      hasDate, dateStart, dateEnd,
    ]
  );
  return rows;
}

export async function getReportKlasifikasi(startDate?: string, endDate?: string) {
  const pool = getDbPool();
  const dateStart = startDate || '2020-01-01';
  const dateEnd = endDate || '2030-12-31';

  const [klasRows] = await pool.query(
    `SELECT k.id, k.kode, k.nama_klasifikasi,
            (SELECT COUNT(*) FROM arsip_surat_keluar sk
             WHERE sk.kode_klasifikasi_id = k.id AND sk.tanggal_surat BETWEEN ? AND ?) AS total_surat_keluar
     FROM klasifikasi_arsip k
     ORDER BY k.kode ASC`,
    [dateStart, dateEnd]
  );

  const [smRows] = await pool.query(
    `SELECT sm.perihal, sm.ringkasan_isi, sm.asal_instansi, k.kode AS kode_klasifikasi
     FROM arsip_surat_masuk sm
     LEFT JOIN klasifikasi_arsip k ON sm.kode_klasifikasi_id = k.id
     WHERE sm.tanggal_diterima BETWEEN ? AND ?`,
    [dateStart, dateEnd]
  );

  const smCountByCode = new Map<string, number>();
  for (const r of smRows as Array<{ perihal: string; ringkasan_isi: string | null; asal_instansi: string; kode_klasifikasi: string | null }>) {
    const code = r.kode_klasifikasi || classifyText(`${r.perihal} ${r.ringkasan_isi || ''} ${r.asal_instansi}`)?.code || '005';
    smCountByCode.set(code, (smCountByCode.get(code) || 0) + 1);
  }

  return (klasRows as Array<{ kode: string; nama_klasifikasi: string; total_surat_keluar: number }>)
    .map((k) => ({
      kode: k.kode,
      nama_klasifikasi: k.nama_klasifikasi,
      total_surat_masuk: smCountByCode.get(k.kode) || 0,
      total_surat_keluar: Number(k.total_surat_keluar || 0),
    }))
    .sort((a, b) => (b.total_surat_masuk + b.total_surat_keluar) - (a.total_surat_masuk + a.total_surat_keluar));
}

export async function getReportAudit(action: string, startDate?: string, endDate?: string) {
  const pool = getDbPool();
  const dateStart = startDate ? `${startDate} 00:00:00` : '2020-01-01 00:00:00';
  const dateEnd = endDate ? `${endDate} 23:59:59` : '2030-12-31 23:59:59';

  const [rows] = await pool.query(
    `SELECT a.id, a.created_at AS waktu_akses,
            COALESCE(u.nama_lengkap, 'System/Tamu') AS nama_pegawai,
            COALESCE(u.role, 'PUBLIC') AS role_pengguna,
            a.action AS tindakan, a.resource AS modul_target,
            a.ip_address, a.user_agent
     FROM audit_logs a
     LEFT JOIN users u ON a.user_id = u.id
     WHERE (? = 'SEMUA' OR a.action = ?)
       AND a.created_at BETWEEN ? AND ?
     ORDER BY a.id DESC
     LIMIT 500`,
    [action, action, dateStart, dateEnd]
  );
  return rows;
}

export async function getReportEkspedisi(startDate?: string, endDate?: string) {
  const pool = getDbPool();
  const dateStart = startDate || '2020-01-01';
  const dateEnd = endDate || '2030-12-31';

  const [rows] = await pool.query(
    `SELECT sk.nomor_agenda, sk.nomor_surat, sk.tanggal_surat, sk.tujuan_instansi, sk.perihal,
            COALESCE(b.nama_bidang, 'Sekretariat') AS bidang_pemrakarsa,
            e.tanggal_kirim, e.kurir_pengirim, e.penerima_nama, e.penerima_telepon, e.catatan_ekspedisi,
            CASE WHEN e.id IS NOT NULL THEN 'TERCATAT' ELSE 'BELUM_TERCATAT' END AS status_ekspedisi
     FROM arsip_surat_keluar sk
     LEFT JOIN buku_ekspedisi e ON e.surat_keluar_id = sk.id
     LEFT JOIN bidang_dispora b ON b.id = sk.bidang_pemrakarsa_id
     WHERE COALESCE(e.tanggal_kirim, sk.tanggal_surat) BETWEEN ? AND ?
     ORDER BY (e.id IS NULL) ASC, COALESCE(e.tanggal_kirim, sk.tanggal_surat) DESC, sk.id ASC`,
    [dateStart, dateEnd]
  );
  return rows;
}
