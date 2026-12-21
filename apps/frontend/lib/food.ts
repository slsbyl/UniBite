/** Cuisine shortcuts shown as round tiles ("What are you craving?"). Matched against a restaurant's name, description and emoji. */
export const CUISINES = [
  { key: 'burgers', label: 'Burgers', emoji: '🍔', words: ['burger', 'grill', '🍔'] },
  { key: 'pizza', label: 'Pizza', emoji: '🍕', words: ['pizza', 'pasta', 'italian', '🍕'] },
  { key: 'shawarma', label: 'Shawarma', emoji: '🌯', words: ['shawarma', 'wrap', 'syrian', '🌯'] },
  { key: 'coffee', label: 'Coffee', emoji: '☕', words: ['coffee', 'cafe', 'bakery', '☕'] },
  { key: 'healthy', label: 'Healthy', emoji: '🥗', words: ['healthy', 'salad', 'bowl', '🥗'] },
  { key: 'desserts', label: 'Desserts', emoji: '🍩', words: ['dessert', 'waffle', 'ice cream', 'sweet', '🍩'] },
  { key: 'juices', label: 'Juices', emoji: '🥤', words: ['juice', 'smoothie', '🥤'] },
  { key: 'egyptian', label: 'Egyptian', emoji: '🍝', words: ['egyptian', 'koshary'] },
] as const;

export const matchesCuisine = (r: any, key: string) => {
  const c = CUISINES.find((x) => x.key === key);
  if (!c) return true;
  const hay = `${r.name} ${r.description} ${r.emoji}`.toLowerCase();
  return c.words.some((w) => hay.includes(w));
};

/** A stable warm colour per restaurant, so every cover looks different without uploaded photos. */
const PALETTES = [
  ['#FFB547', '#FF6A2B'], ['#FFD86B', '#F59E0B'], ['#9BE15D', '#16A34A'], ['#FF9A8B', '#E8590C'],
  ['#FBC2EB', '#F472B6'], ['#7DD3FC', '#0EA5E9'], ['#C4B5FD', '#7C3AED'], ['#FDBA74', '#C2410C'],
];
export function coverOf(id: string = '') {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PALETTES[h % PALETTES.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

export const CROWD_LABEL: Record<string, string> = { low: 'Quiet', medium: 'Busy', high: 'Very busy' };

/** Best active offer as a short pill text, e.g. "10% off · WELCOME10". */
export function offerText(promos: any[]) {
  const p = promos?.[0];
  if (!p) return null;
  return `${p.type === 'percent' ? `${p.value}% off` : `${p.value} EGP off`} · ${p.code}`;
}
