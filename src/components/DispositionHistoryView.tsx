'use client';

import { useState, useMemo } from 'react';
import Icon from './Icon';
import Badge from './Badge';
import DispositionInfoModal from './DispositionInfoModal';
import DispositionFilters, { StatusFilter } from './DispositionFilters';
import DispositionPagination from './DispositionPagination';
import DispositionRowMenu from './DispositionRowMenu';
import { formatDate, letterKey } from '@/lib/format';
import { exportExcel } from '@/lib/exportExcel';
import type { LetterRecord } from '@/types';

interface Props {
  letters: LetterRecord[];
  onSelect: (letter: LetterRecord) => void;
  onSelectDisp?: (letter: LetterRecord) => void;
  onPrint?: (letter: LetterRecord) => void;
  onEdit?: (letter: LetterRecord) => void;
  onExport: () => void;
}

export default function DispositionHistoryView({ letters, onSelect, onSelectDisp, onPrint, onEdit }: Props) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [showInfo, setShowInfo] = useState(false);

  const suratMasuk = useMemo(() => letters.filter((l) => l.direction === 'in' && l.disposition), [letters]);

  const filtered = useMemo(() => {
    return suratMasuk.filter((l) => {
      if (statusFilter !== 'ALL' && l.disposition?.status !== statusFilter) return false;
      if (yearFilter && (l.date ? l.date.slice(0, 4) : '2026') !== yearFilter) return false;
      const refDate = l.disposition?.date || l.date;
      if (monthFilter && refDate && refDate.slice(5, 7) !== monthFilter) return false;
      if (divisionFilter && l.disposition?.division !== divisionFilter) return false;
      if (urgencyFilter && l.type !== urgencyFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase(), disp = l.disposition;
        return (
          l.id.toLowerCase().includes(q) || l.subject.toLowerCase().includes(q) ||
          l.origin.toLowerCase().includes(q) || disp?.official?.toLowerCase().includes(q) ||
          disp?.division?.toLowerCase().includes(q) || disp?.instructions?.some((ins) => ins.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [suratMasuk, statusFilter, yearFilter, monthFilter, divisionFilter, urgencyFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize]
  );

  const statusCounts = useMemo(() => ({
    ALL: suratMasuk.length,
    BELUM_DIPROSES: suratMasuk.filter((l) => l.disposition?.status === 'BELUM_DIPROSES').length,
    PROSES: suratMasuk.filter((l) => l.disposition?.status === 'PROSES').length,
    SELESAI: suratMasuk.filter((l) => l.disposition?.status === 'SELESAI').length,
  }), [suratMasuk]);

  const getStatusBadge = (s?: string) =>
    s === 'BELUM_DIPROSES' ? <Badge type="penting" label="Diterima Persuratan" /> : s === 'PROSES' ? <Badge type="kilat" label="Kepala Dinas" /> : <Badge type="biasa" label="Selesai" />;
  const getStatusLabel = (s?: string) => (s === 'BELUM_DIPROSES' ? 'Diterima Persuratan' : s === 'PROSES' ? 'Kepala Dinas' : 'Selesai');

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2>Daftar Lembar Disposisi</h2>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
              onClick={() => setShowInfo(true)}
              title="Klik untuk melihat penjelasan fungsi riwayat disposisi"
            >
              <Icon name="shield" size={12} />
              <span>Info SOP &amp; Alur</span>
            </button>
          </div>
          <p>Register {suratMasuk.length} lembar instruksi resmi Kepala Dinas terhadap seluruh naskah masuk</p>
        </div>
        <button
          className="btn outline w-full sm:w-auto justify-center"
          disabled={filtered.length === 0}
          onClick={() => void exportExcel(filtered, `Riwayat-Disposisi-${statusFilter === 'ALL' ? 'Semua' : statusFilter}`)}
          type="button"
        >
          <Icon name="download" /> Ekspor Excel
        </button>
      </div>

      <DispositionFilters
        searchQuery={searchQuery} setSearchQuery={(q) => { setSearchQuery(q); setPage(1); }}
        statusFilter={statusFilter} setStatusFilter={(s) => { setStatusFilter(s); setPage(1); }}
        statusCounts={statusCounts}
        yearFilter={yearFilter} setYearFilter={(y) => { setYearFilter(y); setPage(1); }}
        monthFilter={monthFilter} setMonthFilter={(m) => { setMonthFilter(m); setPage(1); }}
        divisionFilter={divisionFilter} setDivisionFilter={(d) => { setDivisionFilter(d); setPage(1); }}
        urgencyFilter={urgencyFilter} setUrgencyFilter={(u) => { setUrgencyFilter(u); setPage(1); }}
        getStatusLabel={getStatusLabel}
      />

      {filtered.length === 0 ? (
        <div className="empty">
          {statusFilter === 'ALL' ? 'Belum ada surat masuk dengan disposisi yang cocok dengan kriteria filter.' : `Tidak ada data disposisi dengan status "${getStatusLabel(statusFilter)}".`}
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '15%' }}>NO. AGENDA</th>
                  <th style={{ width: '25%' }}>ASAL INSTANSI &amp; PERIHAL</th>
                  <th style={{ width: '16%' }}>PEJABAT PENDISPOSISI</th>
                  <th style={{ width: '14%' }}>KEPADA BIDANG</th>
                  <th style={{ width: '15%' }}>INSTRUKSI PIMPINAN</th>
                  <th style={{ width: '15%' }}>POSISI SURAT &amp; BERKAS</th>
                  <th style={{ textAlign: 'right', paddingRight: '14px', width: '72px', minWidth: '72px' }}>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((letter) => (
                  <tr key={letterKey(letter)} className="cursor-pointer hover:bg-slate-50 transition-colors" onClick={() => onSelect(letter)}>
                    <td>
                      <div className="flex items-baseline gap-1.5">
                        <b className="mono text-emerald-800 text-xs font-bold">{letter.id}</b>
                        <span className="font-normal text-slate-500 text-[11px]">/SM/{letter.date ? letter.date.slice(0, 4) : '2026'}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 whitespace-nowrap">
                        {letter.disposition?.date ? formatDate(letter.disposition.date) : (letter.date && formatDate(letter.date))}
                      </p>
                    </td>
                    <td>
                      <b className="text-slate-900 font-semibold">{letter.origin}</b>
                      <p title={letter.subject} className="text-slate-700 text-xs mt-0.5">{letter.subject}</p>
                    </td>
                    <td>
                      <span className="text-xs font-medium text-slate-800">{letter.disposition?.official || 'Pebriadin Hapiz, AP, M.Si'}</span>
                    </td>
                    <td>
                      <span className="text-xs font-semibold text-emerald-900">{letter.disposition?.division || '-'}</span>
                    </td>
                    <td>
                      <span className="text-xs text-slate-700 bg-slate-100 px-2 py-1 rounded inline-block" title={letter.disposition?.instructions?.join(', ') || 'Tindak lanjuti & Koordinasikan'}>
                        {letter.disposition?.instructions?.join(', ') || 'Tindak lanjuti & Koordinasikan'}
                      </span>
                    </td>
                    <td>
                      {getStatusBadge(letter.disposition?.status)}
                      {letter.dispositionFileUrl ? (
                        <button
                          type="button"
                          className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 hover:bg-emerald-200 transition-colors"
                          onClick={(e) => { e.stopPropagation(); onSelectDisp ? onSelectDisp(letter) : onSelect(letter); }}
                          title="Klik untuk membuka dokumen scan lembar disposisi fisik"
                        >
                          <Icon name="file" size={11} /> <span>Scan Disposisi (PDF)</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 block mt-0.5">Sifat: {letter.type}</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <DispositionRowMenu letter={letter} onSelect={onSelect} onSelectDisp={onSelectDisp} onPrint={onPrint} onEdit={onEdit} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DispositionPagination currentCount={paginated.length} totalFiltered={filtered.length} page={currentPage} totalPages={totalPages} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
        </>
      )}
      {showInfo && <DispositionInfoModal onClose={() => setShowInfo(false)} />}
    </section>
  );
}
