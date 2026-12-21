'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

/** "Order this again": order-service returns the old lines, cart-service gets them back (sold-out items are skipped). */
export default function ReorderButton({ orderId, onError, className = 'btn sm' }: { orderId: string; onError?: (m: string) => void; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    setBusy(true);
    try {
      const r: any = await api(`/orders/${orderId}/reorder`, { method: 'POST' });
      let first = true, added = 0;
      for (const line of r.items) {
        try { await api('/cart/items', { method: 'POST', body: { itemId: line.itemId, qty: line.qty, replace: first } }); first = false; added++; } catch { /* sold out or removed */ }
      }
      if (!added) throw new Error('These dishes are not available right now.');
      router.push('/cart');
    } catch (err: any) { onError?.(err.message); setBusy(false); }
  }
  return <button className={className} onClick={go} disabled={busy}>{busy ? 'Adding…' : '🔁 Order again'}</button>;
}
