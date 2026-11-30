'use client';

import { useState } from 'react';
import Icon from './Icon';
import { useDivisions } from '@/hooks/useDivisions';

interface Props {
  id: string;
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  allowCrud?: boolean;
}

export default function DivisionCrudField({ id, label, name, value, onChange, allowCrud = true }: Props) {
  const { items, addDivision, updateDivision, deleteDivision } = useDivisions();
  const [mode, setMode] = useState<'idle' | 'add' | 'edit' | 'delete'>('idle');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; ok: boolean } | null>(null);

  const selectedItem = items.find((d) => (d.display_name || d.nama_bidang) === value || d.nama_bidang === value);
  const canDelete = Boolean(selectedItem && !selectedItem.is_core && selectedItem.id > 9);

  async function handleAdd() {
    const trimmed = draft.trim();
    if (trimmed.length < 2) { setFeedback({ msg: 'Nama minimal 2 karakter.', ok: false }); return; }
    setBusy(true); setFeedback(null);
    try {
      const created = await addDivision(trimmed);
      onChange(created.display_name || created.nama_bidang);
      setDraft(''); setMode('idle');
      setFeedback({ msg: `Ditambahkan permanen: ${created.display_name || created.nama_bidang}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal menambah.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleEdit() {
    if (!selectedItem) return;
    const trimmed = draft.trim();
    if (trimmed.length < 2) { setFeedback({ msg: 'Nama minimal 2 karakter.', ok: false }); return; }
    setBusy(true); setFeedback(null);
    try {
      const updated = await updateDivision(selectedItem.id, trimmed);
      onChange(updated.display_name || updated.nama_bidang);
      setDraft(''); setMode('idle');
      setFeedback({ msg: `Diperbarui menjadi: ${updated.display_name || updated.nama_bidang}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal mengubah.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleDelete() {
    if (!selectedItem) return;
    setBusy(true); setFeedback(null);
    try {
      const removedLabel = selectedItem.display_name || selectedItem.nama_bidang;
      await deleteDivision(selectedItem.id);
      const fallback = items.find((d) => d.id !== selectedItem.id);
      onChange(fallback ? (fallback.display_name || fallback.nama_bidang) : 'Sekretariat');
      setMode('idle');
      setFeedback({ msg: `Dihapus dari daftar: ${removedLabel}`, ok: true });
    } catch (e: unknown) {
      setFeedback({ msg: e instanceof Error ? e.message : 'Gagal menghapus.', ok: false });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[11px] font-semibold text-slate-700">{label}</label>
        {allowCrud && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { setMode(mode === 'add' ? 'idle' : 'add'); setDraft(''); setFeedback(null); }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              title="Tambah bidang / seksi baru ke dropdown"
            >
              <Icon name="plus" size={11} /> <span>Tambah</span>
            </button>
            <button
              type="button"
              disabled={!selectedItem}
              onClick={() => { setMode(mode === 'edit' ? 'idle' : 'edit'); setDraft(selectedItem?.display_name || selectedItem?.nama_bidang || ''); setFeedback(null); }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
              title="Edit nama bidang / seksi terpilih"
            >
              <Icon name="edit" size={11} /> <span>Edit</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => { setMode(mode === 'delete' ? 'idle' : 'delete'); setFeedback(null); }}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                title="Hapus bidang / seksi tambahan yang salah"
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
            setMode('add'); setDraft(''); setFeedback(null);
          } else {
            onChange(e.target.value);
          }
        }}
        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs focus:border-emerald-600 outline-none"
      >
        {items.map((d) => {
          const disp = d.display_name || d.nama_bidang;
          return <option key={d.id} value={disp}>{disp}</option>;
        })}
        {allowCrud && <option value="__add_new__">+ Tambah Bidang / Seksi Baru...</option>}
      </select>

      {mode === 'add' && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
          <p className="text-[11px] font-semibold text-emerald-950">Tambah Bidang / Seksi Permanen</p>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Cth: Seksi Olahraga Rekreasi..."
              className="flex-1 bg-white border border-emerald-300 rounded px-2.5 py-1.5 text-xs outline-none focus:border-emerald-600"
              maxLength={100}
            />
            <button type="button" disabled={busy} onClick={handleAdd} className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer">
              {busy ? '...' : 'Simpan'}
            </button>
            <button type="button" disabled={busy} onClick={() => setMode('idle')} className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-600 text-[11px] cursor-pointer">
              Batal
            </button>
          </div>
        </div>
      )}

      {mode === 'edit' && selectedItem && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
          <p className="text-[11px] font-semibold text-amber-950">Ubah Nama: {selectedItem.display_name || selectedItem.nama_bidang}</p>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="flex-1 bg-white border border-amber-300 rounded px-2.5 py-1.5 text-xs outline-none focus:border-amber-600"
              maxLength={100}
            />
            <button type="button" disabled={busy} onClick={handleEdit} className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer">
              {busy ? '...' : 'Update'}
            </button>
            <button type="button" disabled={busy} onClick={() => setMode('idle')} className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-600 text-[11px] cursor-pointer">
              Batal
            </button>
          </div>
        </div>
      )}

      {mode === 'delete' && selectedItem && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
          <span className="text-[11px] text-rose-900 font-medium">Hapus &quot;{selectedItem.display_name || selectedItem.nama_bidang}&quot;?</span>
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
