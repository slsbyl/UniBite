# Kenzi Wael (248485): restaurant-service, menu-service

> UniBite · CS425 Service-Oriented Computing. Real-time method: **Server-Sent Events (SSE)**.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
|---|---|---|---|
| **restaurant-service** | 4002 | `restaurants_db` | Every campus restaurant/cafeteria: name, building, opening state, capacity per slot, average prep time, live crowd level (`low / medium / high`) and the ETA shown before ordering. Also answers "Break Mode": which restaurants can have food ready in *N* minutes. |
| **menu-service** | 4003 | `menu_db` | Categories and dishes for each restaurant: price, stock, availability, prep time. Validates and decrements stock when an order is placed and restocks on cancel. Publishes every stock/price change on an **SSE stream** so open menus update live (sold-out dishes grey out with no refresh). |

## 2. Architecture diagram

```mermaid
flowchart LR
  FE[Next.js frontend] -->|HTTPS /api| GW[API Gateway :4000]
  FE -. "SSE /menu/stream (direct)" .-> MENU
  GW --> REST[restaurant-service :4002] --> DB1[(restaurants_db)]
  GW --> MENU[menu-service :4003] --> DB2[(menu_db)]
  REST -- "POST /menu/internal/crowd" --> MENU
  ORDER[order-service] -- "validate / decrement / restock (Sally → me)" --> MENU
  ORDER -- "restaurant + load (Sally → me)" --> REST
  CART[cart-service] -- "internal/validate (Sally → me)" --> MENU
  SCHED[schedule-service] -- "GET /restaurants/:id (Reham → me)" --> REST
  REST -- "GET /reviews/restaurant/:id/summary (me → Salsabyl)" --> REV[review-service · Salsabyl]
  REST -- "GET /promotions/active (me → Safa)" --> PROMO[promotion-service · Safa]
  FE -- "rating on cards (top-rated list)" --> REV
```

## 3. API endpoints

All responses are wrapped by the `ResponseInterceptor`: `{ "success": true, "data": ..., "timestamp": "..." }`. Paths below are the public paths behind the gateway (`/api` prefix). `/internal/...` routes need the `x-internal-key` header and the gateway blocks them from outside (403).

### restaurant-service

| Method | Path | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|
| GET | `/restaurants` | List all restaurants with crowd + ETA | – | `[{"id":"6b28…4e","name":"Campus Grill","building":"Student Center","emoji":"🍔","isOpen":true,"crowdLevel":"low","activeOrders":1,"etaMinutes":6}]` |
| GET | `/restaurants/break-mode?minutes=20` | Restaurants that can be ready in time (sorted by ETA) | `?minutes=20` | `[{"name":"Engineering Cafe","etaMinutes":6,"crowdLevel":"low", …}]` |
| GET | `/restaurants/:id/profile` | **Integration endpoint:** my restaurant + its rating (I call review-service) + active offers (I call promotion-service). Used by the SSR restaurant page. | – | `{"restaurant":{"id":"…","name":"Campus Grill","etaMinutes":6, …},"rating":{"available":true,"source":"review-service","average":4.8,"count":12,"distribution":{"5":10,"4":2,"3":0,"2":0,"1":0}},"promotions":{"available":true,"source":"promotion-service","items":[{"code":"LUNCH15","type":"fixed","value":15}]}}` |
| GET | `/restaurants/:id` | One restaurant | – | `{"id":"…","name":"Campus Grill","avgPrepMinutes":6,"capacityPerSlot":5, …}` |
| POST | `/restaurants` | Create (admin) | `{"name":"Green Bowl","building":"Science Faculty","emoji":"🥗","capacityPerSlot":5,"avgPrepMinutes":6}` | `{"_id":"…","name":"Green Bowl","isOpen":true,"crowdLevel":"low"}` |
| PATCH | `/restaurants/:id` | Edit (owner/admin) | `{"avgPrepMinutes":8}` | updated restaurant |
| PATCH | `/restaurants/:id/open` | Open/close (owner/admin) | `{"isOpen":false}` | `{"isOpen":false, …}` |
| POST | `/restaurants/internal/:id/load` | order-service reports active orders → crowd level recalculated and pushed to SSE | `{"activeOrders":7}` | `{"crowdLevel":"medium","etaMinutes":12}` |

### menu-service

| Method | Path | Purpose | Request example | Response example (`data`) |
|---|---|---|---|---|
| GET | `/menu/restaurant/:restaurantId` | Full menu | – | `{"categories":[{"_id":"…","name":"Meals"}],"items":[{"_id":"…","name":"Fries","price":25,"stock":60,"isAvailable":true,"prepMinutes":5}]}` |
| GET | `/menu/stream?restaurantId=` | **SSE stream** (`text/event-stream`) | – | `event: item.soldout`<br>`data: {"type":"item.soldout","restaurantId":"…","data":{"_id":"…","name":"Fries","stock":0,"isAvailable":false}}` |
| POST | `/menu/categories` | Add category (owner) | `{"restaurantId":"…","name":"Drinks","order":2}` | `{"_id":"…","name":"Drinks"}` |
| POST | `/menu/items` | Add dish (owner) | `{"restaurantId":"…","categoryId":"…","name":"Fries","price":25,"emoji":"🍟","stock":60,"prepMinutes":5}` | created item |
| PATCH | `/menu/items/:id` | Edit dish (price change → `price.changed` event) | `{"price":30}` | updated item |
| PATCH | `/menu/items/:id/stock` | Set stock (0 → `item.soldout`) | `{"stock":0}` | `{"stock":0,"isAvailable":false}` |
| DELETE | `/menu/items/:id` | Delete dish | – | `{"deleted":true}` |
| POST | `/menu/internal/validate` | Check items + prices (cart/order) | `{"items":[{"itemId":"…","qty":2}]}` | `{"valid":true,"items":[{"itemId":"…","name":"Fries","price":25,"qty":2,"restaurantId":"…"}],"errors":[]}` |
| POST | `/menu/internal/decrement` · `/restock` | Atomic stock change for an order / a cancel | `{"items":[{"itemId":"…","qty":2}]}` | `{"ok":true}` |
| POST | `/menu/internal/crowd` | Push crowd level to SSE listeners | `{"restaurantId":"…","crowdLevel":"high","etaMinutes":15}` | `{"ok":true}` |

## 4. Database schemas

| Database · collection | Fields |
|---|---|
| `restaurants_db.restaurants` | `name` (string, required), `description`, `building`, `emoji`, `location {lat,lng}`, `openingHours [{day,from,to}]`, `capacityPerSlot` (number, default 5), `avgPrepMinutes` (default 8), `isOpen` (bool), `crowdLevel` (enum low/medium/high), `activeOrders` (number), timestamps |
| `menu_db.categories` | `restaurantId` (string, indexed), `name` (required), `order` (number) |
| `menu_db.items` | `restaurantId` (indexed), `categoryId`, `name` (required), `description`, `price` (≥0), `emoji`, `imageUrl`, `stock` (≥0, default 50), `isAvailable` (bool), `prepMinutes`, `tags [string]`, timestamps |

## 5. Real-time feature: Server-Sent Events

- **Method:** SSE. `GET /menu/stream?restaurantId=<id>` returns `text/event-stream`. Events: `item.soldout`, `item.restocked`, `stock.updated`, `price.changed`, `item.updated`, `crowd.updated`, plus a `ping` heartbeat every 25 s.
- **Why SSE:** the data flows **one way** (server → many students looking at a menu). SSE is plain HTTP, reconnects automatically (`EventSource`), needs no extra library, and is lighter than WebSockets for a broadcast-only feed.
- **Event flow:**
```mermaid
sequenceDiagram
  participant S as Student browser (restaurants/[id])
  participant M as menu-service
  participant K as Restaurant staff (menu-manager)
  S->>M: GET /menu/stream?restaurantId=R (EventSource, stays open)
  K->>M: PATCH /api/menu/items/:id/stock {stock:0}
  M->>M: save → MenuEventsService.emit(item.soldout)
  M-->>S: event: item.soldout  data:{_id, name, isAvailable:false}
  S->>S: LiveMenu patches the item → "Sold out", Add button disabled
```
  The same stream also carries `crowd.updated`: order-service reports load to restaurant-service, which recalculates the crowd level and forwards it to `menu/internal/crowd`.
- **Code:** `apps/services/menu-service/src/menu/menu-stream.controller.ts` (`@Sse('stream')`), `menu-events.service.ts` (RxJS `Subject`), client `apps/frontend/components/LiveMenu.tsx`.
- **How to test:**
  1. `curl -N "http://localhost:4003/menu/stream?restaurantId=<id>"`
  2. Sign in as `campus.grill@unibite.edu`, open `/restaurant/menu-manager`, set a dish's stock to `0`.
  3. The curl prints `event: item.soldout`, and an open `/restaurants/<id>` tab greys the dish out with a "just sold out" note, no refresh needed. Set stock back → `item.restocked`.

## 6. Next.js pages and rendering

| Page | Method | Reason |
|---|---|---|
| `/restaurants` | **ISR** (`revalidate = 60`) | Same list for everyone; a minute-old crowd level is fine, so it is cached and rebuilt in the background. Search/filters run in the browser on the cached data. |
| `/restaurants/[id]` | **SSR** (`dynamic = 'force-dynamic'`) | Menu, stock and crowd must be correct on first paint; SSE then keeps them live. The header (rating + offers) comes from one call to `/restaurants/:id/profile`. |
| `/campus-map` | **SSG** | Static content (buildings + where each kitchen is); built once at build time. |
| `/restaurant/menu-manager` | **CSR** | Private, highly interactive dashboard for staff; needs the user's token in the browser. |

The home page (ISR, 60 s) reuses my restaurant cards: cuisine shortcuts, "Ready fastest right now" and the full list.

Each page prints a "Rendering: …" footer with the reason (component `RenderTag`).

## 7. NestJS building blocks (file names)

| Block | restaurant-service | menu-service |
|---|---|---|
| Controller | `src/restaurants/restaurants.controller.ts` | `src/menu/menu.controller.ts`, `src/menu/menu-stream.controller.ts` |
| Service | `src/restaurants/restaurants.service.ts` | `src/menu/menu.service.ts`, `src/menu/menu-events.service.ts` |
| Module | `src/restaurants/restaurants.module.ts`, `src/app.module.ts` | `src/menu/menu.module.ts`, `src/app.module.ts` |
| DTO | `src/restaurants/dto/restaurant.dto.ts` (CreateRestaurantDto, UpdateRestaurantDto, SetOpenDto, SetLoadDto) | `src/menu/dto/menu.dto.ts` (CreateCategoryDto, CreateItemDto, UpdateItemDto, SetStockDto, LinesDto, CrowdDto) |
| Pipes | global `ValidationPipe` in `src/main.ts`; custom `src/common/parse-object-id.pipe.ts` on `:id`; built-in `DefaultValuePipe` + `ParseIntPipe` on `break-mode?minutes` | global `ValidationPipe`; `ParseObjectIdPipe` on `:id` / `:restaurantId` |
| Interceptor | `src/common/response.interceptor.ts` (`@UseInterceptors` on the controller) | same (not on the SSE controller: a stream must not be JSON-wrapped) |
| Guard | `src/common/jwt-auth.guard.ts`, `roles.guard.ts` + `roles.decorator.ts` (admin / restaurant), `internal-key.guard.ts` (internal load) | JWT + roles (restaurant/admin) on writes, `InternalKeyGuard` on `/internal/*` |
| Schema | `src/restaurants/schemas/restaurant.schema.ts` | `src/menu/schemas/menu.schema.ts` |

## 8. Integration with teammates' services

| Direction | Call | Why | If the other service is down |
|---|---|---|---|
| **restaurant-service → review-service (Salsabyl)** | `GET /reviews/restaurant/:id/summary` inside `GET /restaurants/:id/profile` (`RestaurantsService.profile()`) | My service fetches the star rating itself, so the restaurant page gets restaurant + rating in one response. | 3 s timeout; the profile still returns with `rating.available: false` and the page shows "New". |
| **restaurant-service → promotion-service (Safa)** | `GET /promotions/active` inside the same profile call (both calls run in parallel) | The offers shown under the restaurant header (code, % or EGP off). | 3 s timeout; `promotions.available: false`, no offer strip, the rest of the page works. |
| order-service (Sally) → **menu-service** | `POST /menu/internal/validate`, `/decrement`, `/restock` | Prices and stock are always taken from my service, never trusted from the browser. | Order cannot be placed (fail-safe). |
| cart-service (Sally) → **menu-service** | `POST /menu/internal/validate` | Adding to cart checks the dish exists and is available. | Add to cart fails with a message. |
| order-service (Sally) → **restaurant-service** | `GET /restaurants/:id`, `POST /restaurants/internal/:id/load` | ETA, capacity, and the live crowd level. | Crowd level stays at its last value. |
| schedule-service (Reham) → **restaurant-service** | `GET /restaurants/:id` | Kitchen ETA for the timetable-based slot suggestion. | The suggestion request returns an error message; the rest of the timetable still works. |
| restaurant-service → menu-service (mine) | `POST /menu/internal/crowd` | Forward crowd changes to the SSE stream. | best-effort (`internalSafe`). |
| my pages → review-service (**Salsabyl**) | `GET /reviews/top-rated` | Star rating on every restaurant card (home + `/restaurants`). | The card shows "New" instead of a rating. |

**How to test the integration:** `curl https://unibite-api-gateway.onrender.com/api/restaurants/<id>/profile` returns the restaurant with `rating.source: "review-service"` and `promotions.source: "promotion-service"`. Stop review-service (or point `REVIEW_SERVICE_URL` at a dead port locally): the same call still answers in about 3 s, with `rating.available: false`.

**Env names used for it:** `REVIEW_SERVICE_URL`, `PROMOTION_SERVICE_URL` (restaurant-service).

## 9. Deployment

| Service | URL | Platform |
|---|---|---|
| restaurant-service | `https://unibite-restaurant-service.onrender.com` | Render (Node web service, free) |
| menu-service | `https://unibite-menu-service.onrender.com` | Render |
| Frontend (shared) | `https://unibite-alpha.vercel.app` | Vercel (Next.js, Hobby) |
| API Gateway (shared) | `https://unibite-api-gateway.onrender.com` (health: `/health/all`) | Render |
| auth-service (shared) | `https://unibite-auth-service.onrender.com` | Render |
| Database | MongoDB Atlas cluster: databases `restaurants_db`, `menu_db` | MongoDB Atlas (M0 free) |

Build: `npm install --include=dev && npm run build --workspace=apps/services/<name>` · Start: `node apps/services/<name>/dist/main.js` · Health: `/health`.

**Environment variable names:** `PORT`, `MONGO_URI`, `JWT_SECRET`, `INTERNAL_KEY`, `WEBHOOK_SECRET`, `CORS_ORIGIN`, `TZ_NAME`, `MENU_SERVICE_URL`, `REVIEW_SERVICE_URL`, `PROMOTION_SERVICE_URL` (restaurant-service). Frontend uses `NEXT_PUBLIC_MENU_URL` for the SSE stream.

## 10. Run and test locally

```bash
docker compose up --build -d       # MongoDB + gateway + all services (in the background)
npm install && npm run seed        # demo restaurants, menus, slots, accounts
npm run demo                       # optional: a completed order + an active one
cd apps/frontend && cp .env.example .env.local && npm install && npm run dev
```
Accounts: `campus.grill@unibite.edu / Rest@123` (restaurant), `student@unibite.edu / Student@123`.

| Feature | Screenshot |
|---|---|
| ISR restaurants list with search, filters and crowd meter | ![](screenshots/02-restaurants-isr.jpg) |
| SSR restaurant page with live (SSE) menu and tray bar | ![](screenshots/03-restaurant-menu-sse.jpg) |
| CSR menu manager (stock 0 → sold out everywhere) | ![](screenshots/12-menu-manager.jpg) |
| Home page built from my restaurant cards | ![](screenshots/01-home.jpg) |
