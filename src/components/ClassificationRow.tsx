'use client';

import Icon from './Icon';
import type { KlasifikasiArsip } from '@/types';

interface Props {
  item: KlasifikasiArsip;
  canManage: boolean;
  isConfirming: boolean;
  busy: boolean;
  onOpen: (code: string, dir: 'in' | 'out') => void;
  onEdit: (item: KlasifikasiArsip) => void;
  onDeleteClick: (item: KlasifikasiArsip) => void;
  onConfirmDelete: (item: KlasifikasiArsip) => void;
  onCancelDelete: () => void;
}

export default function ClassificationRow({
  item, canManage, isConfirming, busy, onOpen, onEdit, onDeleteClick, onConfirmDelete, onCancelDelete,
}: Props) {
  const sm = item.sm_count || 0;
  const sk = item.sk_count || 0;
  const total = item.usage_count ?? sm + sk;
  const defaultDir: 'in' | 'out' = (sk > 0 && sm === 0) || sk > sm ? 'out' : 'in';

  return (
    <div className="p-3.5 border-b border-slate-100 hover:bg-emerald-50/30 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(item.kode, defaultDir)}
          className="flex items-start gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
        >
          <span className="code-icon mono bg-emerald-100 text-emerald-900 font-bold px-2.5 py-1.5 rounded text-sm shrink-0">
            {item.kode}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
              <b className="text-slate-900 text-sm font-semibold">{item.nama_klasifikasi}</b>
              {item.is_core && (
                <span className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200">
                  Bawaan
                </span>
              )}
              {sm > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); onOpen(item.kode, 'in'); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onOpen(item.kode, 'in'); } }}
                  className="text-[10px] font-semibold px-2 py-0.5 bg-sky-50 text-sky-800 rounded-full border border-sky-200 hover:bg-sky-100"
                >
                  {sm} Surat Masuk
                </span>
              )}
              {sk > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); onOpen(item.kode, 'out'); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onOpen(item.kode, 'out'); } }}
                  className="text-[10px] font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 rounded-full border border-amber-200 hover:bg-amber-100"
                >
                  {sk} Surat Keluar
                </span>
              )}
              {total === 0 && (
                <span className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full border border-slate-200">
                  0 arsip
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-1">{item.uraian}</p>
            <p className="text-[11px] text-slate-500 italic">
              Retensi aktif {item.retensi_aktif_tahun} th, inaktif {item.retensi_inaktif_tahun} th.
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                <Icon name="edit" size={12} /> <span>Edit</span>
              </button>
              {!item.is_core && (
                <button
                  type="button"
                  onClick={() => onDeleteClick(item)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                    total > 0 ? 'bg-slate-50 text-slate-400 border-slate-200' : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                  title={total > 0 ? `Masih dipakai ${total} arsip surat` : 'Hapus klasifikasi kosong'}
                >
                  <Icon name="trash" size={12} /> <span>Hapus</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => onOpen(item.kode, defaultDir)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-emerald-800 font-semibold hover:bg-emerald-50 cursor-pointer"
          >
            <span>Telusuri</span>
            <Icon name="chevron" size={13} />
          </button>
        </div>
      </div>

      {isConfirming && (
        <div className="mt-2.5 p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs">
          <span className="text-rose-900 font-medium">Hapus permanen kode &quot;{item.kode} - {item.nama_klasifikasi}&quot;?</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" disabled={busy} onClick={() => onConfirmDelete(item)} className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer">
              {busy ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
            <button type="button" disabled={busy} onClick={onCancelDelete} className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-700 cursor-pointer">
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
