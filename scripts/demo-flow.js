// Walks the main scenario through the API Gateway so every page has data to show.
// Run after `npm run seed`:   API=http://localhost:4000/api node scripts/demo-flow.js
// 1) completed order  -> signed webhook to loyalty-service (points) -> review
// 2) active order left in "Preparing" -> visible live on /orders/<id> and /restaurant/orders
const API = process.env.API || 'http://localhost:4000/api';

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(j.message || j)}`);
  return j.success ? j.data : j;
}
const login = (email, password) => call('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.token);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const student = await login('student@unibite.edu', 'Student@123');
  const kitchen = await login('campus.grill@unibite.edu', 'Rest@123');
  const grill = (await call('/restaurants')).find((r) => r.name === 'Campus Grill');
  const menu = await call(`/menu/restaurant/${grill.id}`);
  const pick = (name) => menu.items.find((i) => i.name === name);
  const { slots } = await call(`/slots/wait?restaurantId=${grill.id}`);
  const free = slots.filter((s) => s.available > 0);

  async function order(lines, slot, promoCode) {
    const items = lines.map(([name, qty]) => ({ itemId: pick(name)._id, qty }));
    return call('/orders', { method: 'POST', token: student, body: { restaurantId: grill.id, slotId: slot.id, items, promoCode } });
  }
  const move = (o, status) => call(`/orders/${o.id}/status`, { method: 'PATCH', token: kitchen, body: { status } });

  // 1) completed order + points + review
  const done = await order([['Beef Burger', 1], ['Fries', 2]], free[0], 'WELCOME10');
  for (const s of ['Accepted', 'Preparing', 'Ready', 'Completed']) { await move(done, s); await wait(300); }
  await wait(1500); // webhook -> loyalty-service
  await call('/reviews', { method: 'POST', token: student, body: { orderId: done.id, rating: 5, comment: 'Ready before my break even started. The fries were still hot!' } }).catch((e) => console.log('review skipped:', e.message));
  const wallet = await call('/loyalty/me', { token: student });
  console.log(`completed ${done.orderNumber} -> wallet now ${wallet.points} points (${wallet.tier})`);

  // 2) an order that stays active
  const live = await order([['Koshary Bowl', 1]], free[Math.min(12, free.length - 1)]);
  await move(live, 'Accepted'); await move(live, 'Preparing');
  console.log(`active ${live.orderNumber} is Preparing -> open /orders/${live.id}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
