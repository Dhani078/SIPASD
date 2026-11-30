'use client';

import { useCallback, useEffect, useState } from 'react';
import { divisions as fallbackNames } from '@/data/constants';
import type { BidangDispora } from '@/types';

const DIVISIONS_EVENT = 'sipasd:divisions-updated';

const FALLBACK_ITEMS: BidangDispora[] = fallbackNames.map((name, idx) => ({
  id: idx + 1,
  kode_bidang: `UNIT_${idx + 1}`,
  nama_bidang: name,
  display_name: name,
  nama_kepala: '-',
  nip_kepala: '-',
  is_core: true,
}));

export function notifyDivisionsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DIVISIONS_EVENT));
  }
}

export function useDivisions() {
  const [items, setItems] = useState<BidangDispora[]>(FALLBACK_ITEMS);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/divisions');
      const json = await res.json();
      if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
        setItems(json.data);
      }
    } catch {
      // keep existing items on transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const handler = () => void refresh();
    window.addEventListener(DIVISIONS_EVENT, handler);
    return () => window.removeEventListener(DIVISIONS_EVENT, handler);
  }, [refresh]);

  const addDivision = async (nama: string, kode?: string): Promise<BidangDispora> => {
    const res = await fetch('/api/divisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama_bidang: nama, kode_bidang: kode }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menambah bidang / seksi.');
    }
    await refresh();
    notifyDivisionsChanged();
    return json.data as BidangDispora;
  };

  const updateDivision = async (id: number, nama: string): Promise<BidangDispora> => {
    const res = await fetch('/api/divisions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, nama_bidang: nama }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memperbarui bidang / seksi.');
    }
    await refresh();
    notifyDivisionsChanged();
    return json.data as BidangDispora;
  };

  const deleteDivision = async (id: number): Promise<void> => {
    const res = await fetch(`/api/divisions?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menghapus bidang / seksi.');
    }
    await refresh();
    notifyDivisionsChanged();
  };

  const names = items.map((d) => d.display_name || d.nama_bidang);

  return { items, names, loading, refresh, addDivision, updateDivision, deleteDivision };
}
