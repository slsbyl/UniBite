// Fills a running system with demo data through the API Gateway.
//   API=http://localhost:4000/api node scripts/seed.js
// Safe to run again: existing restaurants are topped up (missing sections and dishes are added), nothing is duplicated.
const API = process.env.API || 'http://localhost:4000/api';
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@unibite.edu', password: process.env.ADMIN_PASSWORD || 'Admin@123' };

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(j.message || j)}`);
  return j.success ? j.data : j;
}
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

// [name, price, emoji, stock, description, tags, prepMinutes]
const MENUS = {
  'Campus Grill': { emoji: '🍔', building: 'Student Center', prep: 7, description: 'Burgers · Grills · Egyptian', cats: {
    'Most ordered': [
      ['Beef Burger', 85, '🍔', 30, '150 g beef patty, cheddar, pickles and house sauce in a brioche bun', ['Popular'], 7],
      ['Grilled Chicken Plate', 95, '🍗', 20, 'Half grilled chicken with rice, tahini and salad', ['High protein'], 9],
    ],
    Meals: [
      ['Koshary Bowl', 40, '🍝', 50, 'Rice, lentils, pasta, crispy onions and spicy tomato sauce', ['Vegan', 'Spicy'], 4],
      ['Chicken Burger', 75, '🍔', 25, 'Crispy fried chicken, lettuce and garlic mayo', [], 7],
      ['Kofta Sandwich', 55, '🥙', 30, 'Grilled kofta in baladi bread with tahini and onions', ['Spicy'], 5],
    ],
    Sides: [
      ['Fries', 25, '🍟', 60, 'Crispy fries with a pinch of sea salt', ['Vegan'], 3],
      ['Onion Rings', 30, '🧅', 40, 'Beer-battered onion rings with ranch', [], 4],
    ],
    Drinks: [
      ['Soft Drink', 15, '🥤', 100, 'Cold can, 330 ml', [], 1],
      ['Water', 8, '💧', 100, '600 ml bottle', [], 1],
    ],
  } },
  'Engineering Cafe': { emoji: '☕', building: 'Engineering Block', prep: 4, description: 'Coffee · Sandwiches · Bakery', cats: {
    Coffee: [
      ['Iced Coffee', 35, '🧋', 40, 'Double espresso over ice with milk', ['Popular'], 3],
      ['Cappuccino', 40, '☕', 50, 'Espresso, steamed milk and thick foam', [], 3],
      ['Spanish Latte', 50, '🥛', 30, 'Sweet condensed milk latte, hot or iced', ['New'], 3],
      ['Tea', 15, '🍵', 60, 'Black tea with fresh mint', ['Vegan'], 2],
    ],
    Snacks: [
      ['Cheese Sandwich', 30, '🥪', 30, 'Toasted with roumy and white cheese', ['Vegetarian'], 4],
      ['Chicken Wrap', 55, '🌯', 25, 'Grilled chicken, veggies and honey mustard', [], 5],
      ['Butter Croissant', 28, '🥐', 30, 'Baked this morning', ['Vegetarian'], 1],
    ],
  } },
  'Green Bowl': { emoji: '🥗', building: 'Science Faculty', prep: 5, description: 'Healthy · Salads · Juices', cats: {
    Bowls: [
      ['Falafel Bowl', 50, '🧆', 30, 'Falafel, hummus, quinoa, pickles and greens', ['Vegan', 'Popular'], 5],
      ['Caesar Salad', 65, '🥗', 20, 'Romaine, grilled chicken, parmesan and croutons', ['High protein'], 4],
      ['Tuna Poke', 85, '🍣', 15, 'Tuna, rice, edamame, avocado and soy dressing', ['New'], 6],
    ],
    Fresh: [
      ['Orange Juice', 30, '🍊', 40, 'Squeezed to order', ['Vegan'], 2],
      ['Green Smoothie', 45, '🥬', 25, 'Spinach, apple, banana and ginger', ['Vegan'], 3],
    ],
  } },
  'Slice Point': { emoji: '🍕', building: 'Library Plaza', prep: 10, description: 'Pizza · Pasta · Italian', cats: {
    Pizza: [
      ['Margherita Slice', 45, '🍕', 40, 'Tomato, mozzarella and basil', ['Vegetarian', 'Popular'], 6],
      ['Pepperoni Slice', 55, '🍕', 35, 'Beef pepperoni and mozzarella', [], 6],
      ['Whole Margherita', 150, '🍕', 12, '30 cm, 8 slices. Good for a group order', ['Share'], 12],
    ],
    Pasta: [
      ['Pink Sauce Penne', 70, '🍝', 25, 'Penne in creamy tomato sauce with chicken', [], 8],
      ['Mac & Cheese', 60, '🧀', 25, 'Three cheeses, baked', ['Vegetarian'], 7],
    ],
  } },
  'Shawarma Corner': { emoji: '🌯', building: 'Business School', prep: 5, description: 'Shawarma · Syrian · Wraps', cats: {
    Shawarma: [
      ['Chicken Shawarma', 55, '🌯', 50, 'Syrian bread, toum, pickles and fries inside', ['Popular'], 4],
      ['Beef Shawarma', 65, '🌯', 40, 'Tahini, tomatoes and onions with sumac', [], 4],
      ['Shawarma Plate', 110, '🍛', 20, 'Chicken shawarma with rice, fries, toum and salad', ['High protein'], 6],
    ],
    Extras: [
      ['Garlic Sauce', 10, '🧄', 80, 'Extra toum', ['Vegan'], 1],
      ['Fattoush', 35, '🥗', 25, 'Crispy bread, sumac and pomegranate', ['Vegan'], 3],
    ],
  } },
  'Sweet Tooth': { emoji: '🍩', building: 'Arts Faculty', prep: 3, description: 'Desserts · Waffles · Ice cream', cats: {
    Sweets: [
      ['Nutella Waffle', 60, '🧇', 25, 'Fresh waffle, Nutella and banana', ['Popular'], 5],
      ['Glazed Donut', 25, '🍩', 40, 'Classic glaze', ['Vegetarian'], 1],
      ['Rice Pudding', 30, '🍮', 30, 'Roz bel laban with nuts', ['Vegetarian'], 1],
    ],
    'Ice cream': [
      ['Two Scoops', 40, '🍨', 40, 'Pick any two flavours at the counter', [], 2],
      ['Milkshake', 55, '🥤', 25, 'Vanilla, chocolate or strawberry', [], 3],
    ],
  } },
  'Juice Lab': { emoji: '🥤', building: 'Sports Complex', prep: 3, description: 'Juices · Smoothies · Protein', cats: {
    Juices: [
      ['Mango Juice', 35, '🥭', 40, 'Thick Egyptian mango', ['Vegan', 'Popular'], 2],
      ['Sugarcane', 20, '🎋', 50, 'Asab, pressed fresh', ['Vegan'], 2],
      ['Lemon Mint', 25, '🍋', 40, 'Frozen lemon with mint', ['Vegan'], 2],
    ],
    'After the gym': [
      ['Protein Shake', 70, '💪', 20, 'Whey, banana, oats and milk', ['High protein'], 3],
      ['Açaí Bowl', 80, '🫐', 15, 'Açaí, granola, berries and honey', ['New'], 4],
    ],
  } },
};

const staffEmail = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@unibite.edu`;

(async () => {
  const { token: admin } = await call('/auth/login', { method: 'POST', body: ADMIN });
  console.log('admin signed in');
  const existing = await call('/restaurants');
  for (const [name, def] of Object.entries(MENUS)) {
    const email = staffEmail(name);
    let r = existing.find((x) => x.name === name);
    if (r) {
      await call(`/restaurants/${r._id}`, { method: 'PATCH', token: admin, body: { description: def.description, avgPrepMinutes: def.prep } }).catch(() => {});
    } else {
      r = await call('/restaurants', { method: 'POST', token: admin, body: { name, emoji: def.emoji, building: def.building, description: def.description, capacityPerSlot: 5, avgPrepMinutes: def.prep } });
      await call('/auth/users', { method: 'POST', token: admin, body: { name: `${name} Staff`, email, password: 'Rest@123', role: 'restaurant', restaurantId: r._id } });
    }
    const { token } = await call('/auth/login', { method: 'POST', body: { email, password: 'Rest@123' } });
    const menu = await call(`/menu/restaurant/${r._id}`);
    let order = 0, added = 0;
    for (const [cat, items] of Object.entries(def.cats)) {
      const c = menu.categories.find((x) => x.name === cat) || await call('/menu/categories', { method: 'POST', token, body: { restaurantId: r._id, name: cat, order } });
      order++;
      for (const [n, price, emoji, stock, description, tags, prepMinutes] of items) {
        const old = menu.items.find((i) => i.name === n);
        if (old) { await call(`/menu/items/${old._id}`, { method: 'PATCH', token, body: { categoryId: c._id, description, tags, emoji } }).catch(() => {}); continue; }
        await call('/menu/items', { method: 'POST', token, body: { restaurantId: r._id, categoryId: c._id, name: n, price, emoji, stock, prepMinutes, description, tags } });
        added++;
      }
    }
    await call('/slots/generate', { method: 'POST', token, body: { restaurantId: r._id, date: today(), from: '08:00', to: '18:00', stepMinutes: 10, capacity: 5 } }).catch(() => {});
    console.log(`${name}: ${added} dishes added | login: ${email} / Rest@123`);
  }
  try {
    await call('/promotions', { method: 'POST', token: admin, body: { title: 'Welcome: 10% off', code: 'WELCOME10', type: 'percent', value: 10, description: 'On your first orders', startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 90 * 864e5).toISOString() } });
    console.log('promo WELCOME10 created');
  } catch (e) { console.log('promo skipped:', e.message); }
  try {
    await call('/promotions', { method: 'POST', token: admin, body: { title: '15 EGP off your lunch', code: 'LUNCH15', type: 'fixed', value: 15, description: 'Any order over 100 EGP', startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 30 * 864e5).toISOString() } });
    console.log('promo LUNCH15 created');
  } catch (e) { console.log('promo skipped:', e.message); }
  try {
    const { token } = await call('/auth/register', { method: 'POST', body: { name: 'Demo Student', email: 'student@unibite.edu', password: 'Student@123' } });
    await call('/schedule', { method: 'PUT', token, body: { walkMinutes: 4, lectures: [0, 1, 2, 3, 4].flatMap((day) => [
      { courseName: 'CS425 Service-Oriented Computing', day, start: '09:00', end: '10:30', building: 'Engineering Block' },
      { courseName: 'MATH301', day, start: '12:00', end: '13:30', building: 'Science Faculty' },
      { courseName: 'CS410', day, start: '14:00', end: '15:30', building: 'Engineering Block' }]) } });
    console.log('demo student: student@unibite.edu / Student@123 (timetable added)');
  } catch (e) { console.log('student skipped:', e.message); }
  console.log('\nDone. Admin:', ADMIN.email, '/', ADMIN.password);
})().catch((e) => { console.error(e.message); process.exit(1); });
