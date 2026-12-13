'use client';

import { useCallback, useEffect, useState } from 'react';
import { classifications as fallbackCodes } from '@/data/constants';
import type { DemoUser, KlasifikasiArsip } from '@/types';

const CLASSIFICATIONS_EVENT = 'sipasd:classifications-updated';

const FALLBACK_ITEMS: KlasifikasiArsip[] = fallbackCodes.map(([kode, nama_klasifikasi], idx) => ({
  id: idx + 1,
  kode,
  nama_klasifikasi,
  uraian: `${nama_klasifikasi} lingkungan Dispora Prov. Kalsel`,
  retensi_aktif_tahun: 2,
  retensi_inaktif_tahun: 5,
  sm_count: 0,
  sk_count: 0,
  usage_count: 0,
  is_core: true,
}));

export function canManageClassificationUser(user?: DemoUser): boolean {
  if (!user) return false;
  const u = user.username?.toLowerCase() || '';
  const n = user.name?.toLowerCase() || '';
  return (
    u === 'developer' ||
    u === 'pengarsip' ||
    u === 'rana' ||
    u === 'admin' ||
    n.includes('rana') ||
    user.role === 'SUPER_ADMIN'
  );
}

export function notifyClassificationsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CLASSIFICATIONS_EVENT));
  }
}

export function useClassifications() {
  const [items, setItems] = useState<KlasifikasiArsip[]>(FALLBACK_ITEMS);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/classification');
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
    window.addEventListener(CLASSIFICATIONS_EVENT, handler);
    return () => window.removeEventListener(CLASSIFICATIONS_EVENT, handler);
  }, [refresh]);

  const addClassification = async (payload: {
    kode: string;
    nama_klasifikasi: string;
    uraian?: string;
  }): Promise<KlasifikasiArsip> => {
    const res = await fetch('/api/classification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menambahkan klasifikasi.');
    }
    await refresh();
    notifyClassificationsChanged();
    return json.data as KlasifikasiArsip;
  };

  const updateClassification = async (payload: {
    id: number;
    kode: string;
    nama_klasifikasi: string;
    uraian?: string;
  }): Promise<KlasifikasiArsip> => {
    const res = await fetch('/api/classification', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memperbarui klasifikasi.');
    }
    await refresh();
    notifyClassificationsChanged();
    return json.data as KlasifikasiArsip;
  };

  const deleteClassification = async (id: number): Promise<void> => {
    const res = await fetch(`/api/classification?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menghapus klasifikasi.');
    }
    await refresh();
    notifyClassificationsChanged();
  };

  return { items, loading, refresh, addClassification, updateClassification, deleteClassification };
}
