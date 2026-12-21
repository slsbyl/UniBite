import { api, safe } from '@/lib/api';
import { offerText } from '@/lib/food';
import { Empty, PageHead, RenderTag } from '@/components/ui';
import RestaurantBrowser from '@/components/RestaurantBrowser';

export const revalidate = 60; // ISR: rebuilt in the background at most once per minute

export default async function Restaurants() {
  const [list, top, promos] = await Promise.all([
    safe(api<any[]>('/restaurants', { revalidate: 60 }), []),
    safe(api<any[]>('/reviews/top-rated', { revalidate: 60 }), []),
    safe(api<any[]>('/promotions/active', { revalidate: 60 }), []),
  ]);
  const ratings = Object.fromEntries(top.map((t) => [t.restaurantId, t]));
  return (
    <>
      <PageHead eyebrow="🍽️ Eat on campus" title="Campus restaurants" sub="Crowd levels refresh every minute here. Open a restaurant for the live menu." />
      {list.length === 0 ? <Empty title="No restaurants yet" hint="The admin has not added any restaurant, or the service is waking up. Try again in a minute." /> : <RestaurantBrowser list={list} ratings={ratings} offer={offerText(promos)} />}
      <RenderTag mode="ISR" why="the list is the same for everyone and can be a minute old, so it is cached and regenerated every 60 s (search and filters run in the browser on the cached data)" />
    </>
  );
}
