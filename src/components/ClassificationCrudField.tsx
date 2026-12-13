'use client';

import { useState } from 'react';
import Icon from './Icon';
import { useClassifications } from '@/hooks/useClassifications';

interface Props {
  id: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  allowCrud?: boolean;
}

export default function ClassificationCrudField({ id, name, value, onChange, allowCrud = false }: Props) {
  const { items, addClassification, updateClassification, deleteClassification } = useClassifications();
  const [mode, setMode] = useState<'idle' | 'add' | 'edit' | 'delete'>('idle');
  const [kodeDraft, setKodeDraft] = useState('');
  const [namaDraft, setNamaDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; ok: boolean } | null>(null);

  const selectedItem = items.find((c) => c.kode === value);
  const canDelete = Boolean(selectedItem && !selectedItem.is_core && (selectedItem.usage_count || 0) === 0);

  async function handleAdd() {
    const k = kodeDraft.trim(), n = namaDraft.trim();
    if (!k || !n) { setFeedback({ msg: 'Kode dan nama klasifikasi wajib diisi.', ok: false }); return; }
    setBusy(true); setFeedback(null);
    try {
      const created = await addClassification({ kode: k, nama_klasifikasi: n });
      onChange(created.kode);
      setKodeDraft(''); setNamaDraft(''); setMode('idle');
      setFeedback({ msg: `Ditambahkan: ${created.kode} - ${created.nama_klasifikasi}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal menambah klasifikasi.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleEdit() {
    if (!selectedItem) return;
    const k = kodeDraft.trim(), n = namaDraft.trim();
    if (!k || !n) { setFeedback({ msg: 'Kode dan nama klasifikasi wajib diisi.', ok: false }); return; }
    setBusy(true); setFeedback(null);
    try {
      const updated = await updateClassification({ id: selectedItem.id, kode: k, nama_klasifikasi: n });
      onChange(updated.kode);
      setKodeDraft(''); setNamaDraft(''); setMode('idle');
      setFeedback({ msg: `Diperbarui: ${updated.kode} - ${updated.nama_klasifikasi}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal mengubah klasifikasi.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleDelete() {
    if (!selectedItem) return;
    setBusy(true); setFeedback(null);
    try {
      const removedKode = selectedItem.kode;
      await deleteClassification(selectedItem.id);
      const fallback = items.find((c) => c.id !== selectedItem.id);
      onChange(fallback ? fallback.kode : '005');
      setMode('idle');
      setFeedback({ msg: `Dihapus dari daftar: ${removedKode}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal menghapus klasifikasi.', ok: false });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[11px] font-semibold text-slate-700">Klasifikasi Arsip</label>
        {allowCrud && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { setMode(mode === 'add' ? 'idle' : 'add'); setKodeDraft(''); setNamaDraft(''); setFeedback(null); }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              title="Tambah kode klasifikasi baru ke dropdown"
            >
              <Icon name="plus" size={11} /> <span>Tambah</span>
            </button>
            <button
              type="button"
              disabled={!selectedItem}
              onClick={() => {
                setMode(mode === 'edit' ? 'idle' : 'edit');
                setKodeDraft(selectedItem?.kode || '');
                setNamaDraft(selectedItem?.nama_klasifikasi || '');
                setFeedback(null);
              }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
              title="Edit kode atau nama klasifikasi terpilih"
            >
              <Icon name="edit" size={11} /> <span>Edit</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => { setMode(mode === 'delete' ? 'idle' : 'delete'); setFeedback(null); }}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                title="Hapus klasifikasi kosong yang tidak dipakai surat"
              >
                <Icon name="trash" size={11} /> <span>Hapus</span>
              </button>
            )}
          </div>
        )}
      </div>

      <select
        id={id}
        name={name}
        value={value}
        onChange={(e) => {
          if (e.target.value === '__add_new__') {
            setMode('add'); setKodeDraft(''); setNamaDraft(''); setFeedback(null);
          } else {
            onChange(e.target.value);
          }
        }}
        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs focus:border-emerald-600 outline-none"
      >
        {value && !items.some((c) => c.kode === value) && <option value={value}>{value}</option>}
        {items.map((c) => (
          <option key={c.id} value={c.kode}>
            {c.kode} - {c.nama_klasifikasi}
          </option>
        ))}
        {allowCrud && <option value="__add_new__">+ Tambah Kode Klasifikasi Baru...</option>}
      </select>

      {(mode === 'add' || (mode === 'edit' && selectedItem)) && (
        <div className={`p-2.5 rounded-lg border space-y-2 ${mode === 'add' ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
          <p className={`text-[11px] font-semibold ${mode === 'add' ? 'text-emerald-950' : 'text-amber-950'}`}>
            {mode === 'add' ? 'Tambah Klasifikasi Permanen' : `Edit Klasifikasi: ${selectedItem?.kode}`}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={kodeDraft}
              onChange={(e) => setKodeDraft(e.target.value)}
              placeholder="Kode (400.4)"
              maxLength={20}
              className="col-span-1 bg-white border border-slate-300 rounded px-2 py-1.5 font-mono text-xs outline-none focus:border-emerald-600"
            />
            <input
              type="text"
              value={namaDraft}
              onChange={(e) => setNamaDraft(e.target.value)}
              placeholder="Nama klasifikasi..."
              maxLength={100}
              className="col-span-2 bg-white border border-slate-300 rounded px-2 py-1.5 text-xs outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button type="button" disabled={busy} onClick={() => setMode('idle')} className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-600 text-[11px] cursor-pointer">
              Batal
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={mode === 'add' ? handleAdd : handleEdit}
              className={`px-2.5 py-1 rounded text-white text-[11px] font-semibold cursor-pointer ${mode === 'add' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-amber-600 hover:bg-amber-700'}`}
            >
              {busy ? '...' : mode === 'add' ? 'Simpan' : 'Update'}
            </button>
          </div>
        </div>
      )}

      {mode === 'delete' && selectedItem && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
          <span className="text-[11px] text-rose-900 font-medium">Hapus kode &quot;{selectedItem.kode}&quot;?</span>
          <div className="flex gap-1.5 shrink-0">
            <button type="button" disabled={busy} onClick={handleDelete} className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer">
              {busy ? '...' : 'Ya, Hapus'}
            </button>
            <button type="button" disabled={busy} onClick={() => setMode('idle')} className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-600 text-[11px] cursor-pointer">
              Batal
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p className={`text-[11px] font-medium ${feedback.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
          {feedback.msg}
        </p>
      )}
    </div>
  );
}
