import { RenderTag } from '@/components/ui';

// SSG
const steps = [
  ['Find food', 'Open a restaurant and check its crowd level and estimated time. Menus update live when something sells out.'],
  ['Choose a pickup time', 'Pick a free slot, or let UniBite suggest one that fits your timetable.'],
  ['Place the order', 'Add a promo code or points. You pay at pickup.'],
  ['Watch it cook', 'Pending, accepted, preparing, ready. You get a notification when it is ready.'],
  ['Show your QR code', 'The restaurant scans it and hands over your food. Rate it afterwards to help others.'],
];
export default function HowTo() {
  return (
    <div className="stack">
      <h1>How to order</h1>
      <div className="stack">{steps.map(([t, d], i) => <div className="ticket" key={t}><div className="main"><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div><div className="stub"><div className="big-no">{i + 1}</div></div></div>)}</div>
      <RenderTag mode="SSG" why="help text is the same for everybody, so it is built once at deploy time" />
    </div>
  );
}
