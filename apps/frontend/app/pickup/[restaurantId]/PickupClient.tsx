'use client';
import { useState } from 'react';
import SlotPicker from '@/components/SlotPicker';

export default function PickupClient({ restaurantId, initial }: { restaurantId: string; initial: any[] }) {
  const [sel, setSel] = useState<string | null>(null);
  return <SlotPicker restaurantId={restaurantId} initial={initial} selectedId={sel} onSelect={(s: any) => setSel(s.id)} />;
}
