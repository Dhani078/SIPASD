'use client';

import { useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { useDivisions } from '@/hooks/useDivisions';
import type { BidangDispora } from '@/types';

interface Props {
  onClose: () => void;
}

export default function ManageDivisionsModal({ onClose }: Props) {
  const { items, addDivision, updateDivision, deleteDivision } = useDivisions();
  const [newName, setNewName] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ msg: string; ok: boolean } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) { setStatus({ msg: 'Nama bidang / seksi minimal 2 karakter.', ok: false }); return; }
    setBusy(true); setStatus(null);
    try {
      const created = await addDivision(trimmed);
      setNewName('');
      setStatus({ msg: `Berhasil ditambahkan: ${created.display_name || created.nama_bidang}`, ok: true });
    } catch (err: unknown) {
      setStatus({ msg: err instanceof Error ? err.message : 'Gagal menambah bidang.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleSaveEdit(item: BidangDispora) {
    const trimmed = editName.trim();
    if (trimmed.length < 2) { setStatus({ msg: 'Nama minimal 2 karakter.', ok: false }); return; }
    setBusy(true); setStatus(null);
    try {
      const updated = await updateDivision(item.id, trimmed);
      setEditId(null);
      setStatus({ msg: `Diperbarui menjadi: ${updated.display_name || updated.nama_bidang}`, ok: true });
    } catch (err: unknown) {
      setStatus({ msg: err instanceof Error ? err.message : 'Gagal mengubah bidang.', ok: false });
    } finally { setBusy(false); }
  }

  async function handleRemove(item: BidangDispora) {
    setBusy(true); setStatus(null);
    try {
      await deleteDivision(item.id);
      setStatus({ msg: `Dihapus: ${item.display_name || item.nama_bidang}`, ok: true });
    } catch (err: unknown) {
      setStatus({ msg: err instanceof Error ? err.message : 'Gagal menghapus bidang.', ok: false });
    } finally { setBusy(false); }
  }

  return (
    <Modal title="Kelola Daftar Bidang Pemrakarsa & Seksi" onClose={onClose} className="max-w-2xl">
      <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs text-slate-700">
        {status && (
          <div className={`p-2.5 rounded-lg border text-xs font-medium ${status.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
            {status.msg}
          </div>
        )}

        <form onSubmit={handleCreate} className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <label htmlFor="new-div-input" className="block font-bold text-emerald-950">Tambah Bidang / Seksi Baru (Permanen ke Dropdown)</label>
          <div className="flex gap-2">
            <input
              id="new-div-input"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Cth: Seksi Kemitraan & Kewirausahaan Pemuda"
              className="flex-1 bg-white border border-emerald-300 rounded-lg px-3 py-2 text-xs outline-none focus:border-emerald-600"
              maxLength={100}
            />
            <button type="submit" disabled={busy} className="btn primary text-xs px-3.5">
              <Icon name="plus" size={14} /> <span>{busy ? 'Menyimpan...' : 'Tambah'}</span>
            </button>
          </div>
        </form>

        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
          {items.map((item) => {
            const label = item.display_name || item.nama_bidang;
            const isEditing = editId === item.id;
            return (
              <div key={item.id} className="p-3 flex items-center justify-between gap-2 hover:bg-slate-50">
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 bg-white border border-amber-300 rounded px-2.5 py-1.5 text-xs outline-none"
                      maxLength={100}
                    />
                    <button type="button" disabled={busy} onClick={() => handleSaveEdit(item)} className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer">
                      Simpan
                    </button>
                    <button type="button" disabled={busy} onClick={() => setEditId(null)} className="px-2 py-1 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <b className="text-slate-900 font-semibold">{label}</b>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${item.is_core ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800'}`}>
                          {item.is_core ? 'Induk' : 'Tambahan'}
                        </span>
                      </div>
                      {item.nama_bidang !== label && (
                        <small className="text-[11px] text-slate-400 block">{item.nama_bidang}</small>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => { setEditId(item.id); setEditName(label); setStatus(null); }}
                        className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-amber-50 text-amber-800 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Icon name="edit" size={12} /> <span>Edit</span>
                      </button>
                      {!item.is_core && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemove(item)}
                          className="px-2 py-1 rounded border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Icon name="trash" size={12} /> <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="modal-actions">
        <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Icon name="shield" size={13} className="text-emerald-700" /> Tersinkronisasi ke TiDB Cloud
        </span>
        <button type="button" className="btn primary text-xs" onClick={onClose}>Selesai</button>
      </div>
    </Modal>
  );
}
