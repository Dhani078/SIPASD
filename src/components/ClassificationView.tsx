'use client';

import { useState, useMemo } from 'react';
import Icon from './Icon';
import ClassificationRow from './ClassificationRow';
import NewClassificationModal from './NewClassificationModal';
import { useClassifications, canManageClassificationUser } from '@/hooks/useClassifications';
import type { LetterRecord, DemoUser, KlasifikasiArsip } from '@/types';

interface Props {
  letters?: LetterRecord[];
  onClassify: (code: string, dir?: 'in' | 'out') => void;
  user?: DemoUser;
}

export default function ClassificationView({ onClassify, user }: Props) {
  const { items: codes, deleteClassification } = useClassifications();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<KlasifikasiArsip | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ msg: string; ok: boolean } | null>(null);

  const canManage = canManageClassificationUser(user);

  const filtered = useMemo(() => {
    if (!query) return codes;
    const q = query.toLowerCase();
    return codes.filter(
      (c) =>
        c.kode.toLowerCase().includes(q) ||
        c.nama_klasifikasi.toLowerCase().includes(q) ||
        c.uraian.toLowerCase().includes(q)
    );
  }, [query, codes]);

  async function handleConfirmDelete(item: KlasifikasiArsip) {
    setBusyId(item.id);
    setFeedback(null);
    try {
      await deleteClassification(item.id);
      setConfirmId(null);
      setFeedback({ msg: `Klasifikasi '${item.kode}' berhasil dihapus.`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal menghapus klasifikasi.', ok: false });
    } finally {
      setBusyId(null);
    }
  }

  function handleDeleteClick(item: KlasifikasiArsip) {
    const total = item.usage_count ?? (item.sm_count || 0) + (item.sk_count || 0);
    if (total > 0) {
      setConfirmId(null);
      setFeedback({
        msg: `Kode '${item.kode}' masih terpakai pada ${total} arsip surat. Gunakan Edit untuk merapikan atau pindahkan suratnya terlebih dahulu.`,
        ok: false,
      });
      return;
    }
    setConfirmId(confirmId === item.id ? null : item.id);
    setFeedback(null);
  }

  return (
    <section className="space-y-4">
      <div className="panel">
        <div className="panel-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2>Master Klasifikasi Arsip Dispora</h2>
              <span className="small-count">{codes.length} Kode Terdaftar</span>
            </div>
            <p>Berdasarkan Permendagri No. 83 Tahun 2022 &amp; Tata Naskah Dinas Pemprov Kalimantan Selatan</p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            {canManage && (
              <button
                type="button"
                onClick={() => { setEditItem(null); setModalOpen(true); setFeedback(null); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs cursor-pointer"
              >
                <Icon name="plus" size={13} />
                <span>Tambah Klasifikasi</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Icon name="shield" size={13} /> Standar SPBE Kalsel
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2">
          <div className="field max-w-md">
            <Icon name="search" />
            <input
              placeholder="Cari kode (005, 400.4, 426) atau nama klasifikasi..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full text-xs"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">
                Reset
              </button>
            )}
          </div>
          {feedback && (
            <div className={`px-3 py-2 rounded-lg text-xs border ${feedback.ok ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>
              {feedback.msg}
            </div>
          )}
        </div>

        <div className="records">
          {filtered.map((item) => (
            <ClassificationRow
              key={item.id}
              item={item}
              canManage={canManage}
              isConfirming={confirmId === item.id}
              busy={busyId === item.id}
              onOpen={(code, dir) => onClassify(code, dir)}
              onEdit={(target) => { setEditItem(target); setModalOpen(true); setFeedback(null); }}
              onDeleteClick={handleDeleteClick}
              onConfirmDelete={handleConfirmDelete}
              onCancelDelete={() => setConfirmId(null)}
            />
          ))}
        </div>
      </div>

      {modalOpen && (
        <NewClassificationModal
          isOpen={modalOpen}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
          editItem={editItem}
          onSaved={() => setFeedback({ msg: editItem ? 'Klasifikasi berhasil diperbarui.' : 'Klasifikasi baru berhasil disimpan.', ok: true })}
        />
      )}
    </section>
  );
}
