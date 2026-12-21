import { Skeleton } from '@/components/ui';

/** Shown instantly while a server-rendered page (SSR / ISR) is loading. */
export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      <Skeleton h={14} w={140} />
      <Skeleton h={44} w="55%" />
      <div className="grid" style={{ marginTop: '1.5rem' }}>
        {[0, 1, 2].map((i) => <div key={i} className="card stack"><Skeleton h={110} r={12} /><Skeleton h={18} w="70%" /><Skeleton h={14} w="40%" /></div>)}
      </div>
    </div>
  );
}
