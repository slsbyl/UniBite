import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { todayStr } from '@/lib/config';
import PickupClient from './PickupClient';
import { RenderTag } from '@/components/ui';

export const dynamic = 'force-dynamic'; // SSR

export default async function Pickup({ params }: { params: { restaurantId: string } }) {
  let r: any, slots: any[] = [];
  try { r = await api(`/restaurants/${params.restaurantId}`, { noStore: true }); } catch { notFound(); }
  slots = await api(`/slots?restaurantId=${params.restaurantId}&date=${todayStr()}`, { noStore: true }).catch(() => []);
  return (
    <div className="stack">
      <h1>Pickup times · {r.name}</h1>
      <p className="muted">Today's free slots, rendered on the server so the first view is never empty. The grid then updates live as other students book.</p>
      <div className="card"><PickupClient restaurantId={params.restaurantId} initial={slots} /></div>
      <p><Link className="btn" href={`/restaurants/${params.restaurantId}`}>Choose your food</Link></p>
      <RenderTag mode="SSR" why="slot availability changes all the time; the server sends the current state, then long polling keeps it fresh" />
    </div>
  );
}
